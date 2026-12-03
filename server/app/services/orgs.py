"""Organization rules.

* Anyone can create an organization (a college, company, NGO, ...) and becomes its owner.
* Joining is by APPROVAL: a person enters the organization's code with a short note (roll number, branch, team) and
  waits; an owner or admin approves or rejects the request. Nobody is let in automatically.
* Only approved members can join the organization's groups. Owners and admins create those groups (class sections,
  departments, teams) and post reminders to them as usual.
* An organization never sees anyone's personal reminders: only the reminders its own groups sent carry its id.
* Removing someone from the organization also removes them from its groups.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

from bson import ObjectId

from app.core.clock import now_ms
from app.core.errors import Conflict, Forbidden, NotFound
from app.db.ids import to_object_id
from app.repositories.groups import GroupRepository
from app.repositories.insights import TaskExtrasRepository
from app.repositories.orgs import OrgRepository
from app.services.groups import GroupService

MAX_ORGS_PER_USER = 10  # joined or asked to join
MAX_ORG_MEMBERS = 20000
MAX_GROUPS_PER_ORG = 200
MAX_PENDING_SHOWN = 500


def _as_dt(value) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    return datetime.fromtimestamp(int(value) / 1000, tz=UTC)


class OrgService:
    def __init__(self, db: Any, groups: GroupService, *, clock=now_ms) -> None:
        self.repo = OrgRepository(db)
        self.group_repo = GroupRepository(db)
        self.groups = groups
        self._clock = clock
        self._extras = TaskExtrasRepository(db)

    def _now(self) -> datetime:
        return _as_dt(self._clock())

    async def _org_and_member(self, user_id: ObjectId, org_id: str, *, active: bool = True) -> tuple[dict, dict]:
        oid = to_object_id(org_id)
        org = await self.repo.get(oid) if oid else None
        member = await self.repo.membership(oid, user_id) if org else None
        if not org or not member or (active and member.get("status") != "active"):
            raise NotFound("Organization not found.")
        return org, member

    async def _require_admin(self, user_id: ObjectId, org_id: str) -> tuple[dict, dict]:
        org, member = await self._org_and_member(user_id, org_id)
        if member["role"] not in ("owner", "admin"):
            raise Forbidden("Only the owner or an admin can do this.")
        return org, member

    async def _out(self, org: dict, member: dict) -> dict:
        admin = member["role"] in ("owner", "admin") and member.get("status") == "active"
        return {
            "id": str(org["_id"]),
            "name": org["name"],
            "type": org.get("type", "other"),
            "code": org["code"] if admin else None,
            "role": member["role"],
            "status": member.get("status", "active"),
            "member_count": int(org.get("member_count", 1)),
            "pending_count": await self.repo.count_status(org["_id"], "pending") if admin else 0,
            "created_at": _as_dt(org["created_at"]),
            "disabled": bool(org.get("disabled")),
        }

    # ---- reading --------------------------------------------------------------------------------------
    async def list_mine(self, user_id: ObjectId) -> list[dict]:
        out = []
        for row in await self.repo.orgs_of(user_id, MAX_ORGS_PER_USER):
            org = await self.repo.get(row["org_id"])
            if org:
                out.append(await self._out(org, row))
        return out

    async def detail(self, user_id: ObjectId, org_id: str) -> dict:
        org, member = await self._org_and_member(user_id, org_id)
        out = await self._out(org, member)
        groups = []
        for g in await self.repo.groups_in(org["_id"], MAX_GROUPS_PER_ORG):
            mine = await self.group_repo.membership(g["_id"], user_id)
            groups.append(
                {
                    "id": str(g["_id"]), "name": g["name"], "member_count": int(g.get("member_count", 0)), "joined": bool(mine),
                    "role": mine["role"] if mine else None, "archived": bool(g.get("archived")),
                }
            )
        out["groups"] = groups
        out["members"], out["requests"] = [], []
        if member["role"] in ("owner", "admin"):  # members do not get a contact list of the whole college
            out["members"] = await self._people(org["_id"], "active", 2000)
            out["requests"] = await self._people(org["_id"], "pending", MAX_PENDING_SHOWN)
        return out

    async def _people(self, org_id: ObjectId, status: str, limit: int) -> list[dict]:
        rows = await self.repo.member_rows(org_id, status, limit)
        users = await self.repo.load_users([r["user_id"] for r in rows])
        return [
            {
                "id": str(r["user_id"]),
                "username": users.get(r["user_id"], {}).get("username", "Member"),
                "avatar_url": users.get(r["user_id"], {}).get("avatar_url"),
                "role": r["role"],
                "note": r.get("note"),
                "since": _as_dt(r.get("joined_at") or r.get("requested_at")) if (r.get("joined_at") or r.get("requested_at")) else None,
            }
            for r in rows
        ]

    # ---- create / join --------------------------------------------------------------------------------
    async def create(self, user_id: ObjectId, name: str, kind: str) -> dict:
        if await self.repo.count_orgs_of(user_id) >= MAX_ORGS_PER_USER:
            raise Conflict(f"You can be in at most {MAX_ORGS_PER_USER} organizations.")
        org = await self.repo.create(user_id, name, kind, self._now())
        return await self._out(org, {"role": "owner", "status": "active"})

    async def request_join(self, user_id: ObjectId, code: str, note: str | None) -> dict:
        org = await self.repo.by_code(code)
        if org is None:
            raise NotFound("No organization has that code. Check it and try again.")
        if org.get("disabled"):
            raise Forbidden("This organization has been turned off by GetRemindMe.")
        existing = await self.repo.membership(org["_id"], user_id)
        if existing:
            return await self._out(org, existing)
        if await self.repo.count_orgs_of(user_id) >= MAX_ORGS_PER_USER:
            raise Conflict(f"You can be in at most {MAX_ORGS_PER_USER} organizations.")
        if int(org.get("member_count", 0)) >= MAX_ORG_MEMBERS:
            raise Conflict("This organization is full.")
        await self.repo.request(org["_id"], user_id, note, self._now())
        return await self._out(org, {"role": "member", "status": "pending"})

    async def cancel_request(self, user_id: ObjectId, org_id: str) -> None:
        org, member = await self._org_and_member(user_id, org_id, active=False)
        if member.get("status") != "pending":
            raise Conflict("You are already a member. Use Leave instead.")
        await self.repo.remove_member(org["_id"], user_id)

    # ---- approvals ------------------------------------------------------------------------------------
    async def approve(self, admin_id: ObjectId, org_id: str, member_id: str) -> None:
        org, _ = await self._require_admin(admin_id, org_id)
        mid = to_object_id(member_id)
        if not mid or not await self.repo.approve(org["_id"], mid, self._now()):
            raise NotFound("Request not found.")

    async def approve_all(self, admin_id: ObjectId, org_id: str) -> int:
        org, _ = await self._require_admin(admin_id, org_id)
        done = 0
        for row in await self.repo.member_rows(org["_id"], "pending", MAX_PENDING_SHOWN):
            done += bool(await self.repo.approve(org["_id"], row["user_id"], self._now()))
        return done

    async def reject(self, admin_id: ObjectId, org_id: str, member_id: str) -> None:
        org, _ = await self._require_admin(admin_id, org_id)
        mid = to_object_id(member_id)
        row = await self.repo.membership(org["_id"], mid) if mid else None
        if not row or row.get("status") != "pending":
            raise NotFound("Request not found.")
        await self.repo.remove_member(org["_id"], mid)

    # ---- members --------------------------------------------------------------------------------------
    async def set_role(self, owner_id: ObjectId, org_id: str, member_id: str, role: str) -> None:
        org, me = await self._org_and_member(owner_id, org_id)
        if me["role"] != "owner":
            raise Forbidden("Only the owner can choose admins.")
        mid = to_object_id(member_id)
        target = await self.repo.membership(org["_id"], mid) if mid else None
        if not target or target["role"] == "owner" or target.get("status") != "active":
            raise NotFound("Member not found.")
        await self.repo.set_role(org["_id"], mid, role)

    async def _drop_from_groups(self, org_id: ObjectId, user_id: ObjectId) -> None:
        for g in await self.repo.groups_in(org_id, MAX_GROUPS_PER_ORG):
            row = await self.group_repo.membership(g["_id"], user_id)
            if not row:
                continue
            if row["role"] == "owner":
                await self.groups.leave(user_id, str(g["_id"]))  # hands the group over
            else:
                await self.group_repo.remove_member(g["_id"], user_id)

    async def remove(self, admin_id: ObjectId, org_id: str, member_id: str) -> None:
        org, me = await self._org_and_member(admin_id, org_id)
        mid = to_object_id(member_id)
        target = await self.repo.membership(org["_id"], mid) if mid else None
        if not target or target.get("status") != "active":
            raise NotFound("Member not found.")
        allowed = me["role"] == "owner" and target["role"] != "owner" or me["role"] == "admin" and target["role"] == "member"
        if not allowed:
            raise Forbidden("You cannot remove this member.")
        await self._drop_from_groups(org["_id"], mid)
        await self.repo.remove_member(org["_id"], mid)

    async def leave(self, user_id: ObjectId, org_id: str) -> None:
        org, me = await self._org_and_member(user_id, org_id)
        await self._drop_from_groups(org["_id"], user_id)
        await self.repo.remove_member(org["_id"], user_id)
        if me["role"] != "owner":
            return
        rest = await self.repo.member_rows(org["_id"], "active", 2000)
        if not rest:
            await self.repo.delete(org["_id"])
            return
        heir = next((r for r in rest if r["role"] == "admin"), rest[0])
        await self.repo.set_owner(org["_id"], heir["user_id"])

    async def rename(self, admin_id: ObjectId, org_id: str, name: str) -> dict:
        org, me = await self._require_admin(admin_id, org_id)
        await self.repo.update(org["_id"], {"name": name})
        org["name"] = name
        return await self._out(org, me)

    async def reset_code(self, admin_id: ObjectId, org_id: str) -> dict:
        """A new code (the old one leaked): people already in stay in."""
        org, me = await self._require_admin(admin_id, org_id)
        org["code"] = await self.repo.new_code(org["_id"])
        return await self._out(org, me)

    async def delete(self, owner_id: ObjectId, org_id: str) -> None:
        org, me = await self._org_and_member(owner_id, org_id)
        if me["role"] != "owner":
            raise Forbidden("Only the owner can delete the organization.")
        await self.repo.delete(org["_id"])

    # ---- groups ---------------------------------------------------------------------------------------
    async def create_group(self, admin_id: ObjectId, org_id: str, name: str) -> dict:
        org, _ = await self._require_admin(admin_id, org_id)
        if org.get("disabled"):
            raise Forbidden("This organization has been turned off by GetRemindMe.")
        if len(await self.repo.groups_in(org["_id"], MAX_GROUPS_PER_ORG)) >= MAX_GROUPS_PER_ORG:
            raise Conflict(f"An organization can have at most {MAX_GROUPS_PER_ORG} groups.")
        group = await self.groups.create(admin_id, name)
        await self.repo.set_group_org(ObjectId(group["id"]), org["_id"])
        group["org_id"] = str(org["_id"])
        return group

    async def join_group(self, user_id: ObjectId, org_id: str, group_id: str) -> dict:
        """One tap for an approved member: no group code needed inside the organization."""
        org, _ = await self._org_and_member(user_id, org_id)
        gid = to_object_id(group_id)
        group = await self.group_repo.get(gid) if gid else None
        if not group or group.get("org_id") != org["_id"]:
            raise NotFound("Group not found.")
        return await self.groups.join(user_id, group["code"])

    # ---- semester rollover ----------------------------------------------------------------------------
    async def _org_group(self, org: dict, group_id: str) -> dict:
        gid = to_object_id(group_id)
        group = await self.group_repo.get(gid) if gid else None
        if not group or group.get("org_id") != org["_id"]:
            raise NotFound("Group not found.")
        return group

    async def archive_group(self, admin_id: ObjectId, org_id: str, group_id: str, archived: bool) -> None:
        """Archived: kept with its history and members' reminders, but nobody can post to or join it."""
        org, _ = await self._require_admin(admin_id, org_id)
        group = await self._org_group(org, group_id)
        await self.group_repo.set_archived(group["_id"], archived)

    async def archive_all(self, admin_id: ObjectId, org_id: str) -> int:
        """End of semester: archive every active group in one go; then make the new semester's groups."""
        org, _ = await self._require_admin(admin_id, org_id)
        count = 0
        for g in await self.repo.groups_in(org["_id"], MAX_GROUPS_PER_ORG):
            if not g.get("archived"):
                await self.group_repo.set_archived(g["_id"], True)
                count += 1
        return count

    # ---- dashboard ------------------------------------------------------------------------------------
    async def stats(self, admin_id: ObjectId, org_id: str, days: int = 30) -> dict:
        """For owners and admins: per group, how many reminders went out and how many members saw and finished them."""
        org, _ = await self._require_admin(admin_id, org_id)
        since = self._now() - timedelta(days=days)
        groups, total_posts, sent_all, seen_all, done_all, done_base = [], 0, 0, 0, 0, 0
        for g in await self.repo.groups_in(org["_id"], MAX_GROUPS_PER_ORG):
            posts = await self.group_repo.posts_in_since(g["_id"], since)
            sent = seen = done = once_sent = 0
            for p in posts:
                n = int(p.get("sent_to", 0))
                sent += n
                seen += await self._extras.count_group_seen(p["_id"])
                if p.get("schedule_type", "once") == "once":
                    once_sent += n
                    done += await self._extras.count_group_done(p["_id"])
            groups.append(
                {
                    "id": str(g["_id"]), "name": g["name"], "archived": bool(g.get("archived")),
                    "members": int(g.get("member_count", 0)), "posts": len(posts),
                    "seen_pct": round(100 * seen / sent, 1) if sent else None,
                    "done_pct": round(100 * done / once_sent, 1) if once_sent else None,
                }
            )
            total_posts += len(posts)
            sent_all, seen_all, done_all, done_base = sent_all + sent, seen_all + seen, done_all + done, done_base + once_sent
        groups.sort(key=lambda g: (g["archived"], g["name"].lower()))
        return {
            "days": days,
            "members": int(org.get("member_count", 1)),
            "pending": await self.repo.count_status(org["_id"], "pending"),
            "groups": groups,
            "posts": total_posts,
            "seen_pct": round(100 * seen_all / sent_all, 1) if sent_all else None,
            "done_pct": round(100 * done_all / done_base, 1) if done_base else None,
        }
