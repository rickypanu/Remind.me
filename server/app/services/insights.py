"""Small services behind the product-health routes, so routes never touch MongoDB (architecture rule A1)."""

from datetime import timedelta
from typing import Any

from bson import ObjectId

from app.core.errors import NotFound
from app.db.ids import to_object_id
from app.notifications.delivery_log import delivery_stats
from app.repositories import UserRepository
from app.repositories.groups import GroupRepository
from app.repositories.insights import ClientErrorRepository, CountsRepository, GroupReportRepository, TaskExtrasRepository
import time

from app.repositories.insights import DeliveryRepository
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


async def load_user(db: Any, user_id: ObjectId) -> dict | None:
    return await UserRepository(db).get(user_id)


async def admin_overview(db: Any, days: int) -> dict:
    counts = CountsRepository(db)
    reports = await GroupReportRepository(db).open_reports()
    return {
        "deliveries": await delivery_stats(db, days),
        "users": await counts.count("users"),
        "groups": await counts.count("groups"),
        "client_errors": await ClientErrorRepository(db).recent(30),
        "group_reports": [
            {"id": str(r["_id"]), "group_id": str(r["group_id"]), "group_name": r.get("group_name"), "reason": r.get("reason"), "created_at": r.get("created_at")}
            for r in reports
        ],
    }


async def set_group_disabled(db: Any, group_id: str, disabled: bool) -> None:
    gid = to_object_id(group_id)
    if gid is None or not await GroupRepository(db).set_disabled(gid, disabled):
        raise NotFound("Group not found.")
    if disabled:
        await GroupReportRepository(db).close_for_group(gid, "actioned")


async def dismiss_report(db: Any, report_id: str) -> None:
    rid = to_object_id(report_id)
    if rid is None:
        raise NotFound("Report not found.")
    await GroupReportRepository(db).set_status(rid, "dismissed")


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
