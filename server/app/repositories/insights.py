"""Storage for the product-health features added in the college-launch release.

``deliveries``     every reminder alert attempt and its result (TTL 30 days), see app/notifications/delivery_log.py
``client_errors``  crashes the website reports about itself (TTL 14 days)
plus the few task / user fields these features own: ``snooze_until``, ``quick_memory``.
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


class FeedbackRepository:
    """One-line answers to "What's one thing that annoyed you?". Anonymous: no user id is kept."""

    def __init__(self, db: Any) -> None:
        self._c = db["feedback"]

    async def insert(self, doc: dict) -> None:
        await self._c.insert_one(doc)

    async def recent(self, limit: int = 20) -> list[dict]:
        rows = await self._c.find({}).sort("created_at", -1).to_list(limit)
        return [{k: r.get(k) for k in ("text", "path", "created_at")} for r in rows]


class TaskExtrasRepository:
    """Task fields owned by push actions (snooze). Reminder TEXT is never read or written here."""

    def __init__(self, db: Any) -> None:
        self._c = db["tasks"]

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

    async def distinct_users(self, query: dict) -> int:
        """How many different users own at least one task matching ``query``."""
        return len(await self._db["tasks"].distinct("user_id", query))
