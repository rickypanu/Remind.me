"""Every reminder alert we try to send, and how it went: the number that says whether the product works.

``deliveries`` {task_id, user_id, channel, offset, target_at, sent_at, late_s, result, created_at}
    channel   tele / web / mail
    offset    the alert, in minutes before the due time (60, 10, 1 ...)
    target_at the moment the alert should have gone out (due_date - offset)
    late_s    seconds between target_at and the send attempt
    result    sent / failed / skipped
Rows expire after 30 days (TTL index ``ttl_deliveries``), so the collection stays small.
"""

import logging
from datetime import timedelta
from typing import Any

from app.repositories.insights import DeliveryRepository
from utils.timezone import as_utc, now_utc

log = logging.getLogger("deliveries")
ON_TIME_SECONDS = 60


async def log_delivery(db: Any, *, task: dict, channel: str, offset: int, result: str, now=None) -> None:
    """Never raises: a broken log must not stop a reminder."""
    try:
        now = now or now_utc()
        target = as_utc(task["due_date"]) - timedelta(minutes=offset)
        await DeliveryRepository(db).insert(
            {
                "task_id": task.get("_id"),
                "user_id": task.get("user_id"),
                "channel": channel,
                "offset": offset,
                "target_at": target,
                "sent_at": now,
                "late_s": max(0, int((now - target).total_seconds())),
                "result": result,
                "created_at": now,
            }
        )
    except Exception:  # noqa: BLE001
        log.warning("Could not record a delivery", exc_info=True)


async def delivery_stats(db: Any, days: int = 7) -> dict:
    """Per channel: attempts, sent, failed, skipped, on-time share and median lateness, for the last ``days``."""
    since = now_utc() - timedelta(days=days)
    rows = await DeliveryRepository(db).since(since)
    out: dict[str, dict] = {}
    for r in rows:
        c = out.setdefault(r.get("channel", "?"), {"attempts": 0, "sent": 0, "failed": 0, "skipped": 0, "_late": []})
        c["attempts"] += 1
        res = r.get("result", "failed")
        c[res if res in ("sent", "failed", "skipped") else "failed"] += 1
        if res == "sent":
            c["_late"].append(int(r.get("late_s", 0)))
    for c in out.values():
        late = sorted(c.pop("_late"))
        c["on_time_pct"] = round(100 * sum(1 for x in late if x <= ON_TIME_SECONDS) / len(late), 1) if late else None
        c["median_late_s"] = late[len(late) // 2] if late else None
    total_sent = sum(c["sent"] for c in out.values())
    tried = sum(c["sent"] + c["failed"] for c in out.values())
    return {"days": days, "channels": out, "sent": total_sent, "success_pct": round(100 * total_sent / tried, 1) if tried else None}
