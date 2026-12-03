"""Groups, their members and the reminders posted to them.

``groups``         {_id, name, code, owner_id, member_count, created_at, org_id?, archived?, disabled?}
``group_members``  {group_id, user_id, role, joined_at}   one document per member, unique (group_id, user_id)
``group_posts``    {group_id, author_id, author_name, title, note, category, due_date, sent_to, created_at}
                   title and note are encrypted with the author's key, like reminder text.
"""

from typing import Any

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.repositories.social import new_code


class GroupRepository:
    def __init__(self, db: Any) -> None:
        self._groups = db["groups"]
        self._members = db["group_members"]
        self._posts = db["group_posts"]
        self._users = db["users"]

    # ---- groups ---------------------------------------------------------------------------------------
    async def create(self, owner_id: ObjectId, name: str, now) -> dict:
        for _ in range(5):
            doc = {"name": name, "code": new_code(), "owner_id": owner_id, "member_count": 1, "created_at": now}
            try:
                result = await self._groups.insert_one(doc)
            except DuplicateKeyError:
                continue
            doc["_id"] = result.inserted_id
            await self._members.insert_one({"group_id": doc["_id"], "user_id": owner_id, "role": "owner", "joined_at": now})
            return doc
        raise RuntimeError("Could not allocate a group code.")

    async def get(self, group_id: ObjectId) -> dict | None:
        return await self._groups.find_one({"_id": group_id})

    async def by_code(self, code: str) -> dict | None:
        return await self._groups.find_one({"code": code})

    async def rename(self, group_id: ObjectId, name: str) -> None:
        await self._groups.update_one({"_id": group_id}, {"$set": {"name": name}})

    async def delete(self, group_id: ObjectId) -> None:
        await self._members.delete_many({"group_id": group_id})
        await self._posts.delete_many({"group_id": group_id})
        await self._groups.delete_one({"_id": group_id})

    # ---- members --------------------------------------------------------------------------------------
    async def membership(self, group_id: ObjectId, user_id: ObjectId) -> dict | None:
        return await self._members.find_one({"group_id": group_id, "user_id": user_id})

    async def add_member(self, group_id: ObjectId, user_id: ObjectId, now) -> bool:
        if await self.membership(group_id, user_id):
            return False
        try:
            await self._members.insert_one({"group_id": group_id, "user_id": user_id, "role": "member", "joined_at": now})
        except DuplicateKeyError:
            return False
        await self._groups.update_one({"_id": group_id}, {"$inc": {"member_count": 1}})
        return True

    async def remove_member(self, group_id: ObjectId, user_id: ObjectId) -> bool:
        result = await self._members.delete_one({"group_id": group_id, "user_id": user_id})
        if getattr(result, "deleted_count", 0):
            await self._groups.update_one({"_id": group_id}, {"$inc": {"member_count": -1}})
            return True
        return False

    async def set_role(self, group_id: ObjectId, user_id: ObjectId, role: str) -> None:
        await self._members.update_one({"group_id": group_id, "user_id": user_id}, {"$set": {"role": role}})

    async def set_owner(self, group_id: ObjectId, user_id: ObjectId) -> None:
        await self._groups.update_one({"_id": group_id}, {"$set": {"owner_id": user_id}})
        await self.set_role(group_id, user_id, "owner")

    async def member_rows(self, group_id: ObjectId, limit: int = 1000) -> list[dict]:
        return await self._members.find({"group_id": group_id}).sort("joined_at", 1).to_list(limit)

    async def groups_of(self, user_id: ObjectId, limit: int = 50) -> list[dict]:
        return await self._members.find({"user_id": user_id}).sort("joined_at", 1).to_list(limit)

    async def count_groups_of(self, user_id: ObjectId) -> int:
        return await self._members.count_documents({"user_id": user_id})

    async def load_users(self, ids: list[ObjectId]) -> dict[ObjectId, dict]:
        if not ids:
            return {}
        rows = await self._users.find({"_id": {"$in": ids}}, {"username": 1, "avatar_url": 1}).to_list(len(ids))
        return {u["_id"]: u for u in rows}

    # ---- posts ----------------------------------------------------------------------------------------
    async def add_post(self, doc: dict) -> ObjectId:
        return (await self._posts.insert_one(doc)).inserted_id

    async def get_post(self, post_id: ObjectId) -> dict | None:
        return await self._posts.find_one({"_id": post_id})

    async def update_post(self, post_id: ObjectId, fields: dict) -> None:
        if fields:
            await self._posts.update_one({"_id": post_id}, {"$set": fields})

    async def delete_post(self, post_id: ObjectId) -> None:
        await self._posts.delete_one({"_id": post_id})

    async def set_disabled(self, group_id: ObjectId, disabled: bool) -> bool:
        result = await self._groups.update_one({"_id": group_id}, {"$set": {"disabled": disabled}})
        return bool(getattr(result, "matched_count", 0))

    async def take_spot(self, post_id: ObjectId, capacity: int) -> bool:
        """One more "Going", only while spots are left (atomic: two people cannot take the last spot)."""
        result = await self._posts.update_one({"_id": post_id, "going": {"$lt": capacity}}, {"$inc": {"going": 1}})
        return bool(getattr(result, "modified_count", 0))

    async def add_going(self, post_id: ObjectId, delta: int) -> None:
        await self._posts.update_one({"_id": post_id}, {"$inc": {"going": delta}})

    async def set_archived(self, group_id: ObjectId, archived: bool) -> None:
        await self._groups.update_one({"_id": group_id}, {"$set": {"archived": archived}})

    async def posts_in_since(self, group_id: ObjectId, since) -> list[dict]:
        return await self._posts.find({"group_id": group_id, "created_at": {"$gte": since}}).sort("created_at", -1).to_list(200)

    async def claim_fanout(self, now, lease_until) -> dict | None:
        """One worker takes one post whose sending is waiting (or whose worker died: lease ran out)."""
        return await self._posts.find_one_and_update(
            {"$or": [{"fanout": "pending"}, {"fanout": "running", "lease_until": {"$lt": now}}]},
            {"$set": {"fanout": "running", "lease_until": lease_until}},
        )

    async def finish_fanout(self, post_id: ObjectId, sent: int) -> None:
        await self._posts.update_one({"_id": post_id}, {"$set": {"fanout": "done", "sent_to": sent}, "$unset": {"lease_until": ""}})

    async def recent_posts(self, group_id: ObjectId, limit: int = 20) -> list[dict]:
        return await self._posts.find({"group_id": group_id}).sort("created_at", -1).to_list(limit)

    async def posts_since(self, author_id: ObjectId, since) -> int:
        return await self._posts.count_documents({"author_id": author_id, "created_at": {"$gte": since}})

    async def delete_all_for_user(self, user_id: ObjectId) -> None:
        """Account deletion: leave every group; groups this person owned pass to the next member or are removed."""
        for row in await self.groups_of(user_id, 1000):
            group = await self.get(row["group_id"])
            await self.remove_member(row["group_id"], user_id)
            if group and group.get("owner_id") == user_id:
                rest = await self.member_rows(row["group_id"], 1)
                if rest:
                    await self.set_owner(row["group_id"], rest[0]["user_id"])
                else:
                    await self.delete(row["group_id"])
