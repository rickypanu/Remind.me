"""Small services behind the product-health routes, so routes never touch MongoDB (architecture rule A1)."""

import time
from datetime import timedelta
from typing import Any

from bson import ObjectId

from app.core.errors import NotFound
from app.db.ids import to_object_id
from app.notifications.delivery_log import delivery_stats
from app.repositories import UserRepository
from app.repositories.insights import (
    ClientErrorRepository,
    CountsRepository,
    DeliveryRepository,
    FeedbackRepository,
    TaskExtrasRepository,
)
from utils.timezone import now_utc


async def snooze(db: Any, user_id: ObjectId, task_id: str, minutes: int) -> str:
    """Ask for one more alert in ``minutes``; the deadline does not move. Returns the new alert time (ISO)."""
    until = now_utc() + timedelta(minutes=minutes)
    oid = to_object_id(task_id)
    if oid is None or not await TaskExtrasRepository(db).set_snooze(user_id, oid, until):
        raise NotFound("Reminder not found.")
    return until.isoformat()


async def record_client_error(db: Any, doc: dict) -> None:
    await ClientErrorRepository(db).insert(doc)


async def record_feedback(db: Any, doc: dict) -> None:
    await FeedbackRepository(db).insert(doc)


async def load_user(db: Any, user_id: ObjectId) -> dict | None:
    return await UserRepository(db).get(user_id)


async def usage_funnel(db: Any, days: int = 7) -> list[dict]:
    """Where new people drop off, counted from data the app already keeps (no tracking events, no per-user list).

    Each step is a number of users: signed up -> made a reminder -> alerts on -> finished a reminder -> active lately.
    """
    counts = CountsRepository(db)
    live = {"deleted": {"$ne": True}}
    since = now_utc() - timedelta(days=days)
    alerts_on = {
        "$or": [
            {"push_subscriptions.0": {"$exists": True}},
            {"telegram_chat_id": {"$exists": True, "$nin": [None, ""]}},
        ]
    }
    finished = {"$or": [{"status": "completed"}, {"completed_count": {"$gt": 0}}]}
    return [
        {"key": "signed_up", "label": "Signed up", "users": await counts.count("users")},
        {"key": "made_reminder", "label": "Made a reminder", "users": await counts.distinct_users(live)},
        {"key": "alerts_on", "label": "Alerts on (push or Telegram)", "users": await counts.count("users", alerts_on)},
        {"key": "finished_one", "label": "Finished a reminder", "users": await counts.distinct_users(finished)},
        {"key": "active", "label": f"Active in the last {days} days", "users": await counts.distinct_users({"updated_at": {"$gte": since}})},
    ]


async def admin_overview(db: Any, days: int) -> dict:
    counts = CountsRepository(db)
    return {
        "deliveries": await delivery_stats(db, days),
        "users": await counts.count("users"),
        "client_errors": await ClientErrorRepository(db).recent(30),
        "funnel": await usage_funnel(db, days),
        "feedback": await FeedbackRepository(db).recent(20),
    }


_public_cache: dict = {"at": 0.0, "value": None}


async def public_stats(db: Any) -> dict:
    """Rounded down (to 10 / 100) and cached for 10 minutes: honest, cheap, and no exact counts leak."""
    if _public_cache["value"] is not None and time.time() - _public_cache["at"] < 600:
        return _public_cache["value"]
    users = await CountsRepository(db).count("users")
    sent = sum(1 for r in await DeliveryRepository(db).since(now_utc() - timedelta(days=30)) if r.get("result") == "sent")
    value = {"students": users // 10 * 10, "reminders_sent_30d": sent // 100 * 100}
    _public_cache.update(at=time.time(), value=value)
    return value
