"""Organizations (a college, company, NGO, coaching centre, hostel or club) and who belongs to them.

``orgs``         {_id, name, type, code, owner_id, member_count, created_at, disabled?}
``org_members``  {org_id, user_id, role, status, note, requested_at, joined_at}   unique (org_id, user_id)
                 status "pending": asked to join with the code, waiting for an admin; "active": approved.
Groups that belong to an organization carry ``org_id`` on the ``groups`` document.
"""

from typing import Any

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.repositories.social import new_code


class OrgRepository:
    def __init__(self, db: Any) -> None:
        self._orgs = db["orgs"]
        self._members = db["org_members"]
        self._groups = db["groups"]
        self._users = db["users"]

    # ---- organizations --------------------------------------------------------------------------------
    async def create(self, owner_id: ObjectId, name: str, kind: str, now) -> dict:
        for _ in range(5):
            doc = {"name": name, "type": kind, "code": new_code(), "owner_id": owner_id, "member_count": 1, "created_at": now}
            try:
                result = await self._orgs.insert_one(doc)
            except DuplicateKeyError:
                continue
            doc["_id"] = result.inserted_id
            await self._members.insert_one(
                {"org_id": doc["_id"], "user_id": owner_id, "role": "owner", "status": "active", "note": None, "requested_at": now, "joined_at": now}
            )
            return doc
        raise RuntimeError("Could not allocate an organization code.")

    async def get(self, org_id: ObjectId) -> dict | None:
        return await self._orgs.find_one({"_id": org_id})

    async def by_code(self, code: str) -> dict | None:
        return await self._orgs.find_one({"code": code})

    async def update(self, org_id: ObjectId, fields: dict) -> None:
        if fields:
            await self._orgs.update_one({"_id": org_id}, {"$set": fields})

    async def new_code(self, org_id: ObjectId) -> str:
        for _ in range(5):
            code = new_code()
            try:
                await self._orgs.update_one({"_id": org_id}, {"$set": {"code": code}})
                return code
            except DuplicateKeyError:
                continue
        raise RuntimeError("Could not allocate an organization code.")

    async def delete(self, org_id: ObjectId) -> None:
        """Removes the organization. Its groups stay, as ordinary groups (members keep their reminders)."""
        await self._groups.update_many({"org_id": org_id}, {"$unset": {"org_id": ""}})
        await self._members.delete_many({"org_id": org_id})
        await self._orgs.delete_one({"_id": org_id})

    # ---- members --------------------------------------------------------------------------------------
    async def membership(self, org_id: ObjectId, user_id: ObjectId) -> dict | None:
        return await self._members.find_one({"org_id": org_id, "user_id": user_id})

    async def request(self, org_id: ObjectId, user_id: ObjectId, note: str | None, now) -> bool:
        try:
            await self._members.insert_one(
                {"org_id": org_id, "user_id": user_id, "role": "member", "status": "pending", "note": note, "requested_at": now, "joined_at": None}
            )
        except DuplicateKeyError:
            return False
        return True

    async def approve(self, org_id: ObjectId, user_id: ObjectId, now) -> bool:
        result = await self._members.update_one(
            {"org_id": org_id, "user_id": user_id, "status": "pending"}, {"$set": {"status": "active", "joined_at": now}}
        )
        if getattr(result, "modified_count", 0):
            await self._orgs.update_one({"_id": org_id}, {"$inc": {"member_count": 1}})
            return True
        return False

    async def remove_member(self, org_id: ObjectId, user_id: ObjectId) -> bool:
        row = await self.membership(org_id, user_id)
        if not row:
            return False
        await self._members.delete_one({"org_id": org_id, "user_id": user_id})
        if row.get("status") == "active":
            await self._orgs.update_one({"_id": org_id}, {"$inc": {"member_count": -1}})
        return True

    async def set_role(self, org_id: ObjectId, user_id: ObjectId, role: str) -> None:
        await self._members.update_one({"org_id": org_id, "user_id": user_id}, {"$set": {"role": role}})

    async def set_owner(self, org_id: ObjectId, user_id: ObjectId) -> None:
        await self._orgs.update_one({"_id": org_id}, {"$set": {"owner_id": user_id}})
        await self.set_role(org_id, user_id, "owner")

    async def member_rows(self, org_id: ObjectId, status: str, limit: int = 1000) -> list[dict]:
        key = "joined_at" if status == "active" else "requested_at"
        return await self._members.find({"org_id": org_id, "status": status}).sort(key, 1).to_list(limit)

    async def count_status(self, org_id: ObjectId, status: str) -> int:
        return await self._members.count_documents({"org_id": org_id, "status": status})

    async def orgs_of(self, user_id: ObjectId, limit: int = 50) -> list[dict]:
        return await self._members.find({"user_id": user_id}).sort("requested_at", 1).to_list(limit)

    async def count_orgs_of(self, user_id: ObjectId) -> int:
        return await self._members.count_documents({"user_id": user_id})

    async def load_users(self, ids: list[ObjectId]) -> dict[ObjectId, dict]:
        if not ids:
            return {}
        rows = await self._users.find({"_id": {"$in": ids}}, {"username": 1, "avatar_url": 1}).to_list(len(ids))
        return {u["_id"]: u for u in rows}

    # ---- groups inside an organization ----------------------------------------------------------------
    async def groups_in(self, org_id: ObjectId, limit: int = 200) -> list[dict]:
        return await self._groups.find({"org_id": org_id}).sort("created_at", 1).to_list(limit)

    async def set_group_org(self, group_id: ObjectId, org_id: ObjectId) -> None:
        await self._groups.update_one({"_id": group_id}, {"$set": {"org_id": org_id}})

    async def delete_all_for_user(self, user_id: ObjectId) -> None:
        """Account deletion: leave every organization; ones this person owned pass to an admin or the next member."""
        for row in await self.orgs_of(user_id, 1000):
            org = await self.get(row["org_id"])
            await self.remove_member(row["org_id"], user_id)
            if org and org.get("owner_id") == user_id:
                rest = await self.member_rows(row["org_id"], "active", 1000)
                if rest:
                    heir = next((r for r in rest if r["role"] == "admin"), rest[0])
                    await self.set_owner(row["org_id"], heir["user_id"])
                else:
                    await self.delete(row["org_id"])
