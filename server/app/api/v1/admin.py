"""/v1/admin: broadcast to every linked Telegram chat (finding S14), protected by the X-Admin-Key header."""

import hmac
import logging
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request

from app.api.deps import AdminUser, Db, get_notifier
from app.core.config import get_settings
from app.core.errors import Forbidden
from app.core.rate_limit import Limits, ip_key, limiter
from app.notifications.dispatch import Notifier
from app.services import announce, insights
from app.services.broadcast import broadcast_to_all
from schemas.announce import AnnounceIn, AnnounceJobOut, AnnounceTestIn, AnnounceTestOut, AudienceOut, JobIdOut
from schemas.insights import AdminOverview
from schemas.notification import StatusResponse
from schemas.telegram import BroadcastIn

log = logging.getLogger("admin_broadcast")

router = APIRouter(tags=["Admin"])


def admin_key_matches(supplied: str | None) -> bool:
    """Constant-time check of the X-Admin-Key header against ADMIN_SECRET. False if no secret is configured."""
    secret = get_settings().admin_secret
    if secret is None or not supplied:
        return False
    return hmac.compare_digest(supplied.encode("utf-8"), secret.get_secret_value().encode("utf-8"))


@router.post("/broadcast", response_model=StatusResponse)
@limiter.limit(Limits.admin, key_func=ip_key)
async def broadcast(
    request: Request,
    data: BroadcastIn,
    bg: BackgroundTasks,
    notifier: Annotated[Notifier, Depends(get_notifier)],
    x_admin_key: Annotated[str | None, Header()] = None,
) -> StatusResponse:
    if not admin_key_matches(x_admin_key):
        log.warning("Rejected an admin broadcast request")
        raise Forbidden("Forbidden")
    # title/body are plain text; send_plain escapes them (no HTML or links can be injected)
    bg.add_task(broadcast_to_all, notifier, data.title, data.body)
    return StatusResponse(status="broadcast started")



# ---- health of the product: for the in-app admin page (is_admin users) -----------------------------
@router.get("/overview", response_model=AdminOverview)
async def overview(admin: AdminUser, db: Db, days: int = 7) -> dict:
    return await insights.admin_overview(db, max(1, min(days, 30)))




# ---- send one update to everyone: Updates page, Telegram, e-mail (in-app Admin page) ----------------------
def _api_base(request: Request) -> str:
    """This API's public address, for unsubscribe links (behind a proxy the scheme can arrive as http)."""
    base = str(request.base_url).rstrip("/")
    if base.startswith("http://") and get_settings().frontend_url.startswith("https://"):
        host = base[len("http://"):]
        if not host.startswith(("localhost", "127.0.0.1")):
            base = "https://" + host
    return base


@router.get("/announce/audience", response_model=AudienceOut)
async def announce_audience(_admin: AdminUser, db: Db, notifier: Annotated[Notifier, Depends(get_notifier)]) -> dict:
    return await announce.audience(db, notifier)


@router.get("/announce/jobs", response_model=list[AnnounceJobOut])
async def announce_jobs(_admin: AdminUser, db: Db) -> list[dict]:
    return await announce.latest_jobs(db)


@router.post("/announce/test", response_model=AnnounceTestOut)
@limiter.limit(Limits.admin)
async def announce_test(
    request: Request, data: AnnounceTestIn, admin: AdminUser, db: Db, notifier: Annotated[Notifier, Depends(get_notifier)]
) -> dict:
    return await announce.send_test(db, notifier, admin, data.title, data.body, _api_base(request))


@router.post("/announce", response_model=JobIdOut)
@limiter.limit(Limits.admin)
async def announce_start(
    request: Request,
    data: AnnounceIn,
    bg: BackgroundTasks,
    admin: AdminUser,
    db: Db,
    notifier: Annotated[Notifier, Depends(get_notifier)],
) -> dict:
    channels = {"updates": data.updates, "telegram": data.telegram, "email": data.email}
    job_id = await announce.start(db, notifier, admin, data.title, data.body, channels)
    bg.add_task(announce.run_job, db, notifier, job_id, _api_base(request))
    log.info("Announcement %s started by an admin (channels: %s)", job_id, channels)
    return {"id": str(job_id)}


@router.post("/announce/{job_id}/resume", response_model=JobIdOut)
@limiter.limit(Limits.admin)
async def announce_resume(
    request: Request, job_id: str, bg: BackgroundTasks, _admin: AdminUser, db: Db, notifier: Annotated[Notifier, Depends(get_notifier)]
) -> dict:
    oid = await announce.resume(db, job_id)
    bg.add_task(announce.run_job, db, notifier, oid, _api_base(request))
    return {"id": job_id}
