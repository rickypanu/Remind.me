"""Storage for the product-health features added in the college-launch release.

``deliveries``     every reminder alert attempt and its result (TTL 30 days), see app/notifications/delivery_log.py
``client_errors``  crashes the website reports about itself (TTL 14 days)
``group_reports``  members reporting a group; admins act on them
plus the few task / user fields these features own: ``group_post_id``, ``snooze_until``, ``quick_memory``.
"""

from datetime import datetime
from typing import Any

from bson import ObjectId


class DeliveryRepository:
    def __init__(self, db: Any) -> None:
        self._c = db["deliveries"]

    async def insert(self, doc: dict) -> None:
        await self._c.insert_one(doc)

    async def since(self, since: datetime, limit: int = 200_000) -> list[dict]:
        return await self._c.find({"created_at": {"$gte": since}}, {"channel": 1, "result": 1, "late_s": 1}).to_list(limit)

    async def was_sent(self, task_id: Any, offset: int) -> bool:
        return await self._c.find_one({"task_id": task_id, "offset": offset, "result": "sent"}) is not None


class ClientErrorRepository:
    def __init__(self, db: Any) -> None:
        self._c = db["client_errors"]

    async def insert(self, doc: dict) -> None:
        await self._c.insert_one(doc)

    async def recent(self, limit: int = 30) -> list[dict]:
        rows = await self._c.find({}).sort("created_at", -1).to_list(limit)
        return [{k: r.get(k) for k in ("message", "path", "release", "created_at")} for r in rows]


class GroupReportRepository:
    def __init__(self, db: Any) -> None:
        self._c = db["group_reports"]

    async def upsert(self, group_id: ObjectId, reporter_id: ObjectId, fields: dict) -> None:
        await self._c.update_one({"group_id": group_id, "reporter_id": reporter_id}, {"$set": fields}, upsert=True)

    async def open_reports(self, limit: int = 50) -> list[dict]:
        return await self._c.find({"status": "open"}).sort("created_at", -1).to_list(limit)

    async def close_for_group(self, group_id: ObjectId, status: str) -> None:
        await self._c.update_many({"group_id": group_id, "status": "open"}, {"$set": {"status": status}})

    async def set_status(self, report_id: ObjectId, status: str) -> None:
        await self._c.update_one({"_id": report_id}, {"$set": {"status": status}})

    async def count(self, query: dict) -> int:
        return await self._c.count_documents(query)


class TaskExtrasRepository:
    """Task fields owned by groups and push actions. Reminder TEXT is never read or written here."""

    def __init__(self, db: Any) -> None:
        self._c = db["tasks"]

    async def set_group_post(
        self, task_id: ObjectId, post_id: ObjectId, *, group_id: ObjectId | None = None, org_id: ObjectId | None = None,
        now: datetime | None = None, kind: str | None = None,
    ) -> None:
        """Marks a member's copy of a group reminder: which post, group and organization it came from.
        ``updated_at`` moves too, so delta sync sends the tagged copy to the member's devices."""
        fields: dict = {"group_post_id": post_id}
        if group_id is not None:
            fields["group_id"] = group_id
        if org_id is not None:
            fields["org_id"] = org_id
        if now is not None:
            fields["updated_at"] = now
        if kind == "event":
            fields["group_kind"] = "event"
        await self._c.update_one({"_id": task_id}, {"$set": fields})

    async def get_copy(self, user_id: ObjectId, task_id: ObjectId) -> dict | None:
        return await self._c.find_one(
            {"_id": task_id, "user_id": user_id, "group_post_id": {"$exists": True}, "deleted": {"$ne": True}},
            {"_id": 1, "group_post_id": 1, "group_kind": 1, "rsvp": 1, "seen_at": 1},
        )

    async def set_rsvp(self, user_id: ObjectId, task_id: ObjectId, answer: str, now: datetime) -> None:
        await self._c.update_one({"_id": task_id, "user_id": user_id}, {"$set": {"rsvp": answer, "updated_at": now}})
        await self._c.update_one({"_id": task_id, "user_id": user_id, "seen_at": {"$exists": False}}, {"$set": {"seen_at": now}})

    async def count_rsvp(self, post_id: ObjectId, answer: str) -> int:
        return await self._c.count_documents({"group_post_id": post_id, "rsvp": answer, "deleted": {"$ne": True}})

    async def mark_seen(self, user_id: ObjectId, task_id: ObjectId, now: datetime) -> bool:
        """The member saw a group reminder (tapped "Seen"). Only their own copy of a group post, once."""
        result = await self._c.update_one(
            {"_id": task_id, "user_id": user_id, "group_post_id": {"$exists": True}, "seen_at": {"$exists": False}, "deleted": {"$ne": True}},
            {"$set": {"seen_at": now, "updated_at": now}},
        )
        return bool(getattr(result, "modified_count", 0))

    async def count_group_seen(self, post_id: ObjectId) -> int:
        """Seen = tapped Seen, or already ticked it off (done means they saw it)."""
        return await self._c.count_documents(
            {"group_post_id": post_id, "deleted": {"$ne": True}, "$or": [{"seen_at": {"$exists": True}}, {"status": "completed"}]}
        )

    async def count_copies(self, post_id: ObjectId) -> int:
        return await self._c.count_documents({"group_post_id": post_id})

    async def copies_of(self, post_id: ObjectId, limit: int) -> list[dict]:
        return await self._c.find(
            {"group_post_id": post_id}, {"_id": 1, "user_id": 1, "status": 1, "seen_at": 1, "deleted": 1, "rsvp": 1}
        ).to_list(limit)

    async def count_group_done(self, post_id: ObjectId) -> int:
        return await self._c.count_documents({"group_post_id": post_id, "status": "completed", "deleted": {"$ne": True}})

    async def open_group_copies(self, post_id: ObjectId, limit: int) -> list[dict]:
        return await self._c.find(
            {"group_post_id": post_id, "status": {"$ne": "completed"}, "deleted": {"$ne": True}}, {"_id": 1, "user_id": 1}
        ).to_list(limit)

    async def set_snooze(self, user_id: ObjectId, task_id: ObjectId, until: datetime) -> bool:
        result = await self._c.update_one(
            {"_id": task_id, "user_id": user_id, "status": {"$ne": "completed"}, "deleted": {"$ne": True}},
            {"$set": {"snooze_until": until}},
        )
        return bool(getattr(result, "matched_count", 0))

    async def snoozed_due(self, now: datetime, limit: int = 500) -> list[ObjectId]:
        rows = await self._c.find(
            {"snooze_until": {"$lte": now}, "status": {"$ne": "completed"}, "deleted": {"$ne": True}}, {"_id": 1}
        ).to_list(limit)
        return [r["_id"] for r in rows]

    async def claim_snooze(self, task_id: ObjectId, now: datetime) -> bool:
        """Only the worker that clears ``snooze_until`` sends the alert."""
        result = await self._c.update_one({"_id": task_id, "snooze_until": {"$lte": now}}, {"$unset": {"snooze_until": ""}})
        return bool(getattr(result, "modified_count", 0))


class QuickMemoryRepository:
    """The sealed (encrypted) quick-add memory on the user document."""

    FIELD = "quick_memory"

    def __init__(self, db: Any) -> None:
        self._c = db["users"]

    async def get(self, user_id: ObjectId) -> dict:
        return await self._c.find_one({"_id": user_id}, {self.FIELD: 1, f"{self.FIELD}_at": 1}) or {}

    async def save(self, user_id: ObjectId, sealed: str, at: Any) -> None:
        await self._c.update_one({"_id": user_id}, {"$set": {self.FIELD: sealed, f"{self.FIELD}_at": at}})

    async def forget(self, user_id: ObjectId) -> None:
        await self._c.update_one({"_id": user_id}, {"$unset": {self.FIELD: "", f"{self.FIELD}_at": ""}})


class CountsRepository:
    def __init__(self, db: Any) -> None:
        self._db = db

    async def count(self, collection: str, query: dict | None = None) -> int:
        return await self._db[collection].count_documents(query or {})
