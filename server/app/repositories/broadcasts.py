"""Announcement jobs (collection ``broadcast_jobs``) and who already got an update e-mail.

A user who received the e-mail of job J carries J in ``mail_broadcasts``; the next batch skips them. That makes a job
safe to resume (after the daily cap or a restart) without anyone getting the same e-mail twice.
"""

from typing import Any

from bson import ObjectId

_EMAIL_AUDIENCE = {"email": {"$exists": True, "$nin": [None, ""]}, "email_updates": {"$ne": False}}


class BroadcastJobRepository:
    def __init__(self, db: Any) -> None:
        self._jobs = db["broadcast_jobs"]
        self._users = db["users"]

    # ---- jobs ------------------------------------------------------------------------------------
    async def create(self, doc: dict) -> ObjectId:
        result = await self._jobs.insert_one(dict(doc))
        return result.inserted_id

    async def get(self, job_id: ObjectId) -> dict | None:
        return await self._jobs.find_one({"_id": job_id})

    async def latest(self, limit: int = 5) -> list[dict]:
        return await self._jobs.find({}).sort("created_at", -1).to_list(limit)

    async def any_running(self, fresh_since) -> bool:
        """A job is still sending if it reported progress after ``fresh_since`` (a crashed worker's job goes stale)."""
        return await self._jobs.count_documents({"status": "sending", "updated_at": {"$gte": fresh_since}}) > 0

    async def claim_for_sending(self, job_id: ObjectId, now, stale_before) -> bool:
        """One worker at a time per job: a job can be (re)started unless another worker is sending it right now."""
        before = await self._jobs.find_one_and_update(
            {"_id": job_id, "$or": [{"status": {"$ne": "sending"}}, {"updated_at": {"$lt": stale_before}}]},
            {"$set": {"status": "sending", "updated_at": now}},
        )
        return before is not None

    async def set(self, job_id: ObjectId, fields: dict) -> None:
        await self._jobs.update_one({"_id": job_id}, {"$set": fields})

    async def add_counts(self, job_id: ObjectId, sent: int, failed: int) -> None:
        await self._jobs.update_one({"_id": job_id}, {"$inc": {"email_sent": sent, "email_failed": failed}})

    # ---- e-mail audience -------------------------------------------------------------------------
    async def count_email_audience(self) -> int:
        return await self._users.count_documents(_EMAIL_AUDIENCE)

    async def count_left(self, job_id: ObjectId) -> int:
        return await self._users.count_documents({**_EMAIL_AUDIENCE, "mail_broadcasts": {"$ne": job_id}})

    async def next_recipients(self, job_id: ObjectId, limit: int) -> list[dict]:
        query = {**_EMAIL_AUDIENCE, "mail_broadcasts": {"$ne": job_id}}
        return await self._users.find(query, {"email": 1}).sort("_id", 1).to_list(limit)

    async def mark_sent(self, user_id: ObjectId, job_id: ObjectId) -> None:
        await self._users.update_one({"_id": user_id, "mail_broadcasts": {"$ne": job_id}}, {"$push": {"mail_broadcasts": job_id}})

    async def unsubscribe(self, user_id: ObjectId) -> bool:
        result = await self._users.update_one({"_id": user_id}, {"$set": {"email_updates": False}})
        return bool(getattr(result, "matched_count", 0))
