"""Send one update to everyone: the Updates page, Telegram and e-mail, started from the in-app Admin page.

* The admin writes PLAIN text. Telegram and e-mail escape it, so nothing can inject markup or links.
* E-mail goes in batches inside a cap per run (``EMAIL_BROADCAST_LIMIT``, for providers with a daily quota). A job
  that hits the cap pauses; "Send to the rest" resumes it later, and nobody gets the same e-mail twice because each
  user who was tried carries the job id (``mail_broadcasts``).
* Every e-mail has a one-click unsubscribe link (signed, per user). Unsubscribing only stops update e-mails; reminder
  alerts and the backup e-mail are not affected.
"""

import asyncio
import logging
from datetime import timedelta
from typing import Any

import jwt
from bson import ObjectId

from app.core.config import get_settings
from app.core.errors import BadRequest, Conflict, NotFound
from app.notifications.dispatch import Notifier
from app.repositories import BroadcastJobRepository
from app.repositories.insights import CountsRepository
from app.services.announcements import AnnouncementService
from app.services.broadcast import broadcast_to_all
from app.services.email import send_announcement_email
from utils.timezone import now_utc

log = logging.getLogger("announce")

UNSUB_PURPOSE = "email-unsub"
UNSUB_LIFETIME = timedelta(days=400)
STALE_AFTER = timedelta(minutes=30)  # a "sending" job with no progress for this long was killed by a restart
BATCH = 25


# ---- unsubscribe links --------------------------------------------------------------------------------
def _key() -> str:
    return get_settings().secret_key.get_secret_value() + "|email-unsub"


def unsubscribe_token(user_id: Any) -> str:
    now = now_utc()
    claims = {"sub": str(user_id), "pur": UNSUB_PURPOSE, "iat": int(now.timestamp()), "exp": int((now + UNSUB_LIFETIME).timestamp())}
    return jwt.encode(claims, _key(), algorithm="HS256")


def read_unsubscribe_token(token: str) -> ObjectId:
    try:
        claims = jwt.decode(token, _key(), algorithms=["HS256"], options={"require": ["exp", "sub", "pur"]})
    except jwt.PyJWTError as exc:
        raise BadRequest("This link is not valid any more. Turn update e-mails off in Profile → Notifications.") from exc
    if claims.get("pur") != UNSUB_PURPOSE or not ObjectId.is_valid(claims.get("sub")):
        raise BadRequest("This link is not valid any more. Turn update e-mails off in Profile → Notifications.")
    return ObjectId(claims["sub"])


async def unsubscribe(db: Any, token: str) -> None:
    await BroadcastJobRepository(db).unsubscribe(read_unsubscribe_token(token))


def _links(api_base: str, user_id: Any) -> tuple[str, str]:
    front = get_settings().frontend_url.rstrip("/")
    return f"{front}/updates", f"{api_base.rstrip('/')}/v1/email/unsubscribe?t={unsubscribe_token(user_id)}"


# ---- audience and test ----------------------------------------------------------------------------------
async def audience(db: Any, notifier: Notifier) -> dict:
    jobs = BroadcastJobRepository(db)
    telegram = await CountsRepository(db).count("users", {"telegram_chat_id": {"$exists": True, "$nin": [None, ""]}})
    return {
        "email": await jobs.count_email_audience(),
        "telegram": telegram,
        "email_ready": get_settings().email_enabled,
        "telegram_ready": bool(notifier.telegram.enabled),
        "email_limit": get_settings().email_broadcast_limit,
    }


async def send_test(db: Any, notifier: Notifier, admin: dict, title: str, body: str, api_base: str) -> dict:
    """The same e-mail and Telegram message, only to the admin, to check them before everyone gets them."""
    result = {"email": "skipped", "telegram": "skipped"}
    if admin.get("email") and get_settings().email_enabled:
        app_url, unsub = _links(api_base, admin["_id"])
        try:
            ok = await send_announcement_email(admin["email"], title, body, app_url, unsub)
        except Exception:  # noqa: BLE001
            log.warning("Test update e-mail failed", exc_info=True)
            ok = False
        result["email"] = "sent" if ok else "failed"
    chat = admin.get("telegram_chat_id")
    if chat and notifier.telegram.enabled:
        outcome = await notifier.telegram.send_plain(chat, title, body)
        result["telegram"] = getattr(outcome, "value", str(outcome))
    return result


# ---- the job ---------------------------------------------------------------------------------------------
def public_job(job: dict) -> dict:
    return {
        "id": str(job["_id"]),
        "title": job.get("title", ""),
        "channels": job.get("channels", {}),
        "status": job.get("status", "queued"),
        "created_at": job.get("created_at"),
        "finished_at": job.get("finished_at"),
        "email_total": job.get("email_total", 0),
        "email_sent": job.get("email_sent", 0),
        "email_failed": job.get("email_failed", 0),
        "email_left": job.get("email_left"),
        "telegram_sent": job.get("telegram_sent"),
        "telegram_failed": job.get("telegram_failed"),
        "error": job.get("error"),
    }


async def start(db: Any, notifier: Notifier, admin: dict, title: str, body: str, channels: dict) -> ObjectId:
    """Validate, post to the Updates page (instant) and create the job. The caller runs ``run_job`` in the background."""
    settings = get_settings()
    if not any(channels.values()):
        raise BadRequest("Pick at least one place to send this.")
    if channels.get("email") and not settings.email_enabled:
        raise BadRequest("E-mail is not set up on the server (BREVO_API_KEY and EMAIL_SENDER_ADDRESS).")
    if channels.get("telegram") and not notifier.telegram.enabled:
        raise BadRequest("Telegram is not set up on the server.")
    jobs = BroadcastJobRepository(db)
    now = now_utc()
    if await jobs.any_running(now - STALE_AFTER):
        raise Conflict("Another update is still being sent. Wait for it to finish.")

    if channels.get("updates"):
        await AnnouncementService(db).create(title, body)
    return await jobs.create(
        {
            "title": title,
            "body": body,
            "channels": {k: bool(v) for k, v in channels.items()},
            "created_by": admin.get("_id"),
            "created_at": now,
            "updated_at": now,
            "status": "queued",
            "email_total": await jobs.count_email_audience() if channels.get("email") else 0,
            "email_sent": 0,
            "email_failed": 0,
        }
    )


async def run_job(db: Any, notifier: Notifier, job_id: ObjectId, api_base: str) -> None:
    """Telegram once, then e-mail up to the cap. Safe to call again for the same job (resume)."""
    jobs = BroadcastJobRepository(db)
    now = now_utc()
    if not await jobs.claim_for_sending(job_id, now, now - STALE_AFTER):
        return
    job = await jobs.get(job_id)
    if job is None:
        return
    channels = job.get("channels", {})
    try:
        if channels.get("telegram") and not job.get("telegram_done"):
            counts = await broadcast_to_all(notifier, job["title"], job["body"])
            await jobs.set(job_id, {"telegram_done": True, "telegram_sent": counts["sent"], "telegram_failed": counts["failed"], "updated_at": now_utc()})

        if channels.get("email"):
            budget = max(0, int(get_settings().email_broadcast_limit))
            while budget > 0:
                batch = await jobs.next_recipients(job_id, min(BATCH, budget))
                if not batch:
                    break
                results = await asyncio.gather(*(_mail_one(jobs, job, user, api_base) for user in batch))
                sent = sum(1 for ok in results if ok)
                await jobs.add_counts(job_id, sent, len(results) - sent)
                await jobs.set(job_id, {"updated_at": now_utc()})
                budget -= len(batch)
            left = await jobs.count_left(job_id)
        else:
            left = 0
        await jobs.set(job_id, {"status": "done" if left == 0 else "paused", "email_left": left, "finished_at": now_utc(), "updated_at": now_utc()})
    except Exception as exc:  # noqa: BLE001 - the admin page must show that it stopped
        log.exception("Announcement %s stopped", job_id)
        await jobs.set(job_id, {"status": "failed", "error": type(exc).__name__, "updated_at": now_utc()})


async def _mail_one(jobs: BroadcastJobRepository, job: dict, user: dict, api_base: str) -> bool:
    app_url, unsub = _links(api_base, user["_id"])
    try:
        ok = await send_announcement_email(user["email"], job["title"], job["body"], app_url, unsub)
    except Exception:  # noqa: BLE001 - one bad address must not stop the rest
        ok = False
    # Tried once per job, sent or not: a bad address is not retried forever, and nobody gets it twice.
    await jobs.mark_sent(user["_id"], job["_id"])
    return ok


async def latest_jobs(db: Any) -> list[dict]:
    return [public_job(j) for j in await BroadcastJobRepository(db).latest(5)]


async def resume(db: Any, job_id: str) -> ObjectId:
    oid = ObjectId(job_id) if ObjectId.is_valid(job_id) else None
    job = await BroadcastJobRepository(db).get(oid) if oid else None
    if job is None:
        raise NotFound("Update not found.")
    if job.get("status") not in ("paused", "failed"):
        raise BadRequest("This update has nothing left to send.")
    return oid
