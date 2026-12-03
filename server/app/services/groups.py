"""Group rules.

* Anyone can create a group (they become its owner) and share its code; anyone with the code can join.
* The owner and the admins they pick can post a reminder. It is created in every member's own list through the
  normal create path (moderation, validation, encryption), marked with the group and the sender.
* Members can leave at any time. When the owner leaves, the oldest admin (or the oldest member) takes over;
  the last person out removes the group.
"""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from typing import Any

from bson import ObjectId

from app.core.clock import now_ms
from app.core.errors import BadRequest, Conflict, Forbidden, NotFound
from app.db.ids import to_object_id
from app.repositories.groups import GroupRepository
from app.repositories.insights import GroupReportRepository, TaskExtrasRepository
from app.repositories.orgs import OrgRepository
from app.services.tasks import TaskService
from schemas.task import TaskCreate, TaskUpdate
from utils.crypto import decrypt_text, encrypt_text

MAX_MEMBERS = 400  # a large class section; a whole department should use several groups
MAX_GROUPS_PER_USER = 20
MAX_POSTS_PER_HOUR = 40  # a 30-line date sheet sent at once still fits
MAX_BULK_ITEMS = 30
FANOUT_CONCURRENCY = 25  # creates in flight at once: a 400-member post takes about as long as 16 single creates
# Copies made during the request itself. More than this (a big section, or a whole date sheet) and the post is answered
# at once and the rest is sent by the background job (notifications/jobs.group_fanout), which survives a restart.
INLINE_FANOUT = 60
FANOUT_LEASE = timedelta(minutes=5)

log = logging.getLogger("groups")


def _as_dt(value) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    return datetime.fromtimestamp(int(value) / 1000, tz=UTC)


class GroupService:
    def __init__(self, db: Any, tasks: TaskService, *, clock=now_ms) -> None:
        self.repo = GroupRepository(db)
        self.tasks = tasks
        self._clock = clock
        self._extras = TaskExtrasRepository(db)
        self._reports = GroupReportRepository(db)
        self._orgs = OrgRepository(db)

    def _now(self) -> datetime:
        return _as_dt(self._clock())

    async def _group_and_role(self, user_id: ObjectId, group_id: str) -> tuple[dict, str]:
        gid = to_object_id(group_id)
        group = await self.repo.get(gid) if gid else None
        member = await self.repo.membership(gid, user_id) if group else None
        if not group or not member:
            raise NotFound("Group not found.")
        return group, member["role"]

    @staticmethod
    def _out(group: dict, role: str) -> dict:
        return {
            "id": str(group["_id"]),
            "name": group["name"],
            "code": group["code"],
            "role": role,
            "member_count": int(group.get("member_count", 1)),
            "created_at": _as_dt(group["created_at"]),
            "disabled": bool(group.get("disabled")),
            "org_id": str(group["org_id"]) if group.get("org_id") else None,
            "archived": bool(group.get("archived")),
        }

    # ---- reading --------------------------------------------------------------------------------------
    async def list_mine(self, user_id: ObjectId) -> list[dict]:
        out = []
        for row in await self.repo.groups_of(user_id, MAX_GROUPS_PER_USER):
            group = await self.repo.get(row["group_id"])
            if group:
                out.append(self._out(group, row["role"]))
        return out

    async def detail(self, user_id: ObjectId, group_id: str) -> dict:
        group, role = await self._group_and_role(user_id, group_id)
        out = self._out(group, role)
        out["members"] = []
        if role in ("owner", "admin"):  # members do not see each other: no class-wide contact list
            rows = await self.repo.member_rows(group["_id"], MAX_MEMBERS)
            users = await self.repo.load_users([r["user_id"] for r in rows])
            for r in rows:
                u = users.get(r["user_id"], {})
                out["members"].append(
                    {"id": str(r["user_id"]), "username": u.get("username", "Member"), "avatar_url": u.get("avatar_url"), "role": r["role"]}
                )
        return out

    async def posts(self, user_id: ObjectId, group_id: str) -> list[dict]:
        group, _ = await self._group_and_role(user_id, group_id)
        return [await self._post_out(p) for p in await self.repo.recent_posts(group["_id"])]

    async def _post_out(self, p: dict) -> dict:
        author = p["author_id"]
        schedule = p.get("schedule_type", "once")
        done = None
        if schedule == "once":
            done = await self._extras.count_group_done(p["_id"])
        seen = await self._extras.count_group_seen(p["_id"])
        event = p.get("kind") == "event"
        return {
            "id": str(p["_id"]),
            "title": decrypt_text(author, "group_post", p["title"]) or "",
            "note": decrypt_text(author, "group_post", p["note"]) if p.get("note") else None,
            "category": p.get("category", "Shared"),
            "due_date": _as_dt(p["due_date"]) if p.get("due_date") else None,
            "schedule_type": schedule,
            "time_of_day": p.get("time_of_day"),
            "weekdays": p.get("weekdays") or [],
            "author": p.get("author_name", "Admin"),
            "sent_to": int(p.get("sent_to", 0)),
            "done": done,
            "seen": seen,
            "sending": p.get("fanout") in ("pending", "running"),
            "kind": "event" if event else "reminder",
            "capacity": p.get("capacity"),
            "going": await self._extras.count_rsvp(p["_id"], "going") if event else 0,
            "maybe": await self._extras.count_rsvp(p["_id"], "maybe") if event else 0,
            "assigned": len(p["assignees"]) if p.get("assignees") else None,
            "created_at": _as_dt(p["created_at"]),
        }

    # ---- membership -----------------------------------------------------------------------------------
    async def create(self, user_id: ObjectId, name: str) -> dict:
        if await self.repo.count_groups_of(user_id) >= MAX_GROUPS_PER_USER:
            raise Conflict(f"You can be in at most {MAX_GROUPS_PER_USER} groups.")
        group = await self.repo.create(user_id, name, self._now())
        return self._out(group, "owner")

    async def join(self, user_id: ObjectId, code: str) -> dict:
        group = await self.repo.by_code(code)
        if group is None:
            raise NotFound("No group has that code. Check it and try again.")
        if group.get("disabled"):
            raise Forbidden("This group has been turned off by GetRemindMe.")
        existing = await self.repo.membership(group["_id"], user_id)
        if group.get("archived") and not existing:
            raise Forbidden("This group is archived (last semester). Ask your admin for the new group.")
        if existing:
            return self._out(group, existing["role"])
        if group.get("org_id"):
            # A group inside an organization (a college section, a company team) is only for its approved members.
            row = await self._orgs.membership(group["org_id"], user_id)
            if not row or row.get("status") != "active":
                org = await self._orgs.get(group["org_id"])
                name = org["name"] if org else "the organization"
                raise Forbidden(f"This group is part of {name}. Ask to join {name} first; an admin will approve you.")
        if int(group.get("member_count", 0)) >= MAX_MEMBERS:
            raise Conflict("This group is full.")
        if await self.repo.count_groups_of(user_id) >= MAX_GROUPS_PER_USER:
            raise Conflict(f"You can be in at most {MAX_GROUPS_PER_USER} groups.")
        await self.repo.add_member(group["_id"], user_id, self._now())
        group = await self.repo.get(group["_id"])
        return self._out(group, "member")

    async def leave(self, user_id: ObjectId, group_id: str) -> None:
        group, role = await self._group_and_role(user_id, group_id)
        await self.repo.remove_member(group["_id"], user_id)
        if role != "owner":
            return
        rows = await self.repo.member_rows(group["_id"], MAX_MEMBERS)
        if not rows:
            await self.repo.delete(group["_id"])
            return
        heir = next((r for r in rows if r["role"] == "admin"), rows[0])
        await self.repo.set_owner(group["_id"], heir["user_id"])

    async def delete(self, user_id: ObjectId, group_id: str) -> None:
        group, role = await self._group_and_role(user_id, group_id)
        if role != "owner":
            raise Forbidden("Only the owner can delete the group.")
        await self.repo.delete(group["_id"])

    async def rename(self, user_id: ObjectId, group_id: str, name: str) -> dict:
        group, role = await self._group_and_role(user_id, group_id)
        if role not in ("owner", "admin"):
            raise Forbidden("Only the owner or an admin can rename the group.")
        await self.repo.rename(group["_id"], name)
        group["name"] = name
        return self._out(group, role)

    async def set_role(self, user_id: ObjectId, group_id: str, member_id: str, role: str) -> None:
        group, my_role = await self._group_and_role(user_id, group_id)
        if my_role != "owner":
            raise Forbidden("Only the owner can choose admins.")
        mid = to_object_id(member_id)
        target = await self.repo.membership(group["_id"], mid) if mid else None
        if not target or target["role"] == "owner":
            raise NotFound("Member not found.")
        await self.repo.set_role(group["_id"], mid, role)

    async def remove(self, user_id: ObjectId, group_id: str, member_id: str) -> None:
        group, my_role = await self._group_and_role(user_id, group_id)
        mid = to_object_id(member_id)
        target = await self.repo.membership(group["_id"], mid) if mid else None
        if not target:
            raise NotFound("Member not found.")
        allowed = my_role == "owner" and target["role"] != "owner" or my_role == "admin" and target["role"] == "member"
        if not allowed:
            raise Forbidden("You cannot remove this member.")
        await self.repo.remove_member(group["_id"], mid)

    # ---- posting --------------------------------------------------------------------------------------
    async def _require_poster(self, user_id: ObjectId, group_id: str) -> dict:
        group, role = await self._group_and_role(user_id, group_id)
        if role not in ("owner", "admin"):
            raise Forbidden("Only the owner or an admin can send reminders to the group.")
        if group.get("disabled"):
            raise Forbidden("This group has been turned off by GetRemindMe.")
        if group.get("archived"):
            raise Forbidden("This group is archived. Un-archive it or send from the new group.")
        return group

    async def _fan_out(self, rows: list[dict], work) -> list[bool]:
        """Run ``work(member_id)`` for every member, FANOUT_CONCURRENCY at a time; one failure does not stop the rest."""
        gate = asyncio.Semaphore(FANOUT_CONCURRENCY)

        async def one(member_id: ObjectId) -> bool:
            async with gate:
                try:
                    await work(member_id)
                    return True
                except Exception:  # noqa: BLE001
                    log.warning("Group change for one member failed", exc_info=True)
                    return False

        return list(await asyncio.gather(*(one(r["user_id"]) for r in rows)))

    @staticmethod
    def _schedule(now: datetime, schedule_type: str, due_date, time_of_day, weekdays) -> tuple:
        weekdays = sorted(set(weekdays or []))
        if schedule_type == "once":
            if due_date is None:
                raise BadRequest("Pick a date and time.")
            if due_date.tzinfo is None:
                due_date = due_date.replace(tzinfo=UTC)
            if due_date < now - timedelta(minutes=5):
                raise BadRequest("Pick a time in the future.")
            return due_date, None, []
        if not time_of_day:
            raise BadRequest("Pick a time for the repeating reminder.")
        if schedule_type == "weekly" and not weekdays:
            raise BadRequest("Pick at least one day of the week.")
        return None, time_of_day, weekdays if schedule_type == "weekly" else []

    def _payload(self, group: dict, post: dict) -> TaskCreate:
        """A member's copy of a post. ``client_id`` makes it idempotent: a retried send never makes a second copy."""
        author = post["author_id"]
        note = decrypt_text(author, "group_post", post["note"]) if post.get("note") else None
        description = f"{group['name']} · from {post.get('author_name', 'Admin')}" + (f"\n{note}" if note else "")
        return TaskCreate(
            title=decrypt_text(author, "group_post", post["title"]) or "Group reminder",
            description=description[:1000], category=post.get("category", "Shared"), due_date=post.get("due_date"),
            schedule_type=post.get("schedule_type", "once"), time_of_day=post.get("time_of_day"),
            weekdays=post.get("weekdays") or [], client_id=f"grp-{post['_id']}",
        )

    async def _give(self, group: dict, post: dict, payload: TaskCreate, member_id: ObjectId) -> None:
        created = await self.tasks.create(member_id, payload.model_copy())
        await self._extras.set_group_post(
            ObjectId(created["id"]), post["_id"], group_id=group["_id"], org_id=group.get("org_id"), now=self._now(), kind=post.get("kind")
        )

    async def _targets(self, group: dict, post: dict) -> list[dict]:
        """Who gets a copy: everyone, or only the chosen people (assignees)."""
        rows = await self.repo.member_rows(group["_id"], MAX_MEMBERS)
        chosen = set(post.get("assignees") or [])
        return [r for r in rows if r["user_id"] in chosen] if chosen else rows

    async def _check_assignees(self, group: dict, ids: list[str] | None) -> list[ObjectId]:
        out: list[ObjectId] = []
        for raw in ids or []:
            oid = to_object_id(raw)
            if not oid or not await self.repo.membership(group["_id"], oid):
                raise BadRequest("Pick people who are in this group.")
            if oid not in out:
                out.append(oid)
        return out

    async def _send_one(self, user_id: ObjectId, group: dict, author_name: str, item: dict, *, inline: bool) -> dict:
        now = self._now()
        due_date, time_of_day, weekdays = self._schedule(now, item.get("schedule_type", "once"), item.get("due_date"), item.get("time_of_day"), item.get("weekdays"))
        note = (item.get("note") or "").strip() or None
        doc = {
            "group_id": group["_id"], "author_id": user_id, "author_name": author_name,
            "title": encrypt_text(user_id, "group_post", item["title"]),
            "note": encrypt_text(user_id, "group_post", note) if note else None,
            "category": item.get("category") or "Shared", "due_date": due_date, "schedule_type": item.get("schedule_type", "once"),
            "time_of_day": time_of_day, "weekdays": weekdays, "sent_to": 0, "created_at": now,
            "fanout": "inline" if inline else "starting",
            "kind": item.get("kind") or "reminder", "going": 0,
            "capacity": item.get("capacity") if item.get("kind") == "event" else None,
            "assignees": await self._check_assignees(group, item.get("assignees")),
        }
        doc["_id"] = await self.repo.add_post(doc)
        payload = self._payload(group, doc)
        # The poster's own copy first, through the normal create path (moderation, validation, encryption): a title
        # that moderation refuses stops here, before anyone else gets it.
        try:
            await self._give(group, doc, payload, user_id)
        except Exception:
            await self.repo.delete_post(doc["_id"])
            raise
        if not inline:
            await self.repo.update_post(doc["_id"], {"sent_to": 1, "fanout": "pending"})
            return await self._post_out(await self.repo.get_post(doc["_id"]))
        rows = [r for r in await self._targets(group, doc) if r["user_id"] != user_id]
        sent = 1 + sum(await self._fan_out(rows, lambda mid: self._give(group, doc, payload, mid)))
        await self.repo.update_post(doc["_id"], {"sent_to": sent, "fanout": "done"})
        return await self._post_out(await self.repo.get_post(doc["_id"]))

    async def post(
        self, user_id: ObjectId, group_id: str, *, title: str, due_date: datetime | None, note: str | None, category: str,
        author_name: str, schedule_type: str = "once", time_of_day: str | None = None, weekdays: list[int] | None = None,
        kind: str = "reminder", capacity: int | None = None, assignees: list[str] | None = None,
    ) -> dict:
        group = await self._require_poster(user_id, group_id)
        if await self.repo.posts_since(user_id, self._now() - timedelta(hours=1)) >= MAX_POSTS_PER_HOUR:
            raise Conflict("You have sent a lot of group reminders in the last hour. Try again later.")
        item = {
            "title": title, "due_date": due_date, "note": note, "category": category, "schedule_type": schedule_type,
            "time_of_day": time_of_day, "weekdays": weekdays, "kind": kind, "capacity": capacity, "assignees": assignees,
        }
        copies = len(assignees) + 1 if assignees else int(group.get("member_count", 1))
        inline = copies <= INLINE_FANOUT
        return await self._send_one(user_id, group, author_name, item, inline=inline)

    async def post_many(self, user_id: ObjectId, group_id: str, items: list[dict], *, author_name: str) -> list[dict]:
        """A whole date sheet or timetable at once. Every line is checked before anything is sent."""
        group = await self._require_poster(user_id, group_id)
        if not items:
            raise BadRequest("Nothing to send.")
        if len(items) > MAX_BULK_ITEMS:
            raise BadRequest(f"Send at most {MAX_BULK_ITEMS} reminders at once.")
        now = self._now()
        if await self.repo.posts_since(user_id, now - timedelta(hours=1)) + len(items) > MAX_POSTS_PER_HOUR:
            raise Conflict("That is more group reminders than allowed in one hour. Send fewer, or try again later.")
        for item in items:
            self._schedule(now, item.get("schedule_type", "once"), item.get("due_date"), item.get("time_of_day"), item.get("weekdays"))
        inline = int(group.get("member_count", 1)) * len(items) <= INLINE_FANOUT
        return [await self._send_one(user_id, group, author_name, item, inline=inline) for item in items]

    async def resume_fanouts(self, max_posts: int = 5) -> int:
        """Background job: finish sending posts to every member. Safe to run in several processes at once (each post
        is claimed with a lease) and after a crash (copies are idempotent per post, so a member never gets two)."""
        done = 0
        for _ in range(max_posts):
            now = self._now()
            post = await self.repo.claim_fanout(now, now + FANOUT_LEASE)
            if post is None:
                break
            group = await self.repo.get(post["group_id"])
            if group is None:
                await self.repo.finish_fanout(post["_id"], int(post.get("sent_to", 0)))
                continue
            payload = self._payload(group, post)
            rows = await self._targets(group, post)
            await self._fan_out(rows, lambda mid, g=group, p=post, pl=payload: self._give(g, p, pl, mid))
            await self.repo.finish_fanout(post["_id"], await self._extras.count_copies(post["_id"]))
            done += 1
        return done

    # ---- seen -----------------------------------------------------------------------------------------
    async def mark_seen(self, user_id: ObjectId, task_id: str) -> None:
        tid = to_object_id(task_id)
        if tid:
            await self._extras.mark_seen(user_id, tid, self._now())

    async def rsvp(self, user_id: ObjectId, task_id: str, answer: str) -> dict:
        """Going / Maybe / Can't on an event. With spots (a volunteer shift), "Going" waits for a free spot."""
        tid = to_object_id(task_id)
        copy = await self._extras.get_copy(user_id, tid) if tid else None
        if not copy:
            raise NotFound("Reminder not found.")
        if copy.get("group_kind") != "event":
            raise BadRequest("This reminder does not ask for an answer.")
        post = await self.repo.get_post(copy["group_post_id"])
        if not post:
            raise NotFound("The group took this event back.")
        before = copy.get("rsvp")
        if answer != before:
            if answer == "going":
                if post.get("capacity"):
                    if not await self.repo.take_spot(post["_id"], int(post["capacity"])):
                        raise Conflict("All spots are taken. Pick Maybe and the organizer can add you.")
                else:
                    await self.repo.add_going(post["_id"], 1)
            if before == "going":
                await self.repo.add_going(post["_id"], -1)
            await self._extras.set_rsvp(user_id, tid, answer, self._now())
        return {"answer": answer, "going": await self._extras.count_rsvp(post["_id"], "going"), "capacity": post.get("capacity")}

    async def post_status(self, user_id: ObjectId, group_id: str, post_id: str) -> dict:
        """For the owner and admins: who ticked it, who saw it, who has not seen it yet."""
        group, role = await self._group_and_role(user_id, group_id)
        if role not in ("owner", "admin"):
            raise Forbidden("Only the owner or an admin can see this.")
        pid = to_object_id(post_id)
        post = await self.repo.get_post(pid) if pid else None
        if not post or post["group_id"] != group["_id"]:
            raise NotFound("Group reminder not found.")
        copies = await self._extras.copies_of(post["_id"], MAX_MEMBERS + 50)
        users = await self.repo.load_users([c["user_id"] for c in copies])
        out: dict = {"going": [], "maybe": [], "declined": [], "done": [], "seen": [], "not_seen": [], "removed": []}
        answer_key = {"going": "going", "maybe": "maybe", "no": "declined"}
        for c in copies:
            person = {"id": str(c["user_id"]), "username": users.get(c["user_id"], {}).get("username", "Member")}
            if post.get("kind") == "event" and c.get("rsvp") in answer_key and not c.get("deleted"):
                out[answer_key[c["rsvp"]]].append(person)
                continue
            if c.get("deleted"):
                out["removed"].append(person)
            elif c.get("status") == "completed":
                out["done"].append(person)
            elif c.get("seen_at"):
                out["seen"].append(person)
            else:
                out["not_seen"].append(person)
        for key in out:
            out[key].sort(key=lambda p: p["username"].lower())
        return out

    async def _own_post(self, user_id: ObjectId, group_id: str, post_id: str) -> tuple[dict, dict]:
        group = await self._require_poster(user_id, group_id)
        pid = to_object_id(post_id)
        post = await self.repo.get_post(pid) if pid else None
        if not post or post["group_id"] != group["_id"]:
            raise NotFound("Group reminder not found.")
        return group, post

    async def _open_copies(self, post_id: ObjectId) -> list[dict]:
        """Members' copies of a post that are not done or deleted yet."""
        return await self._extras.open_group_copies(post_id, MAX_MEMBERS)

    async def edit_post(self, user_id: ObjectId, group_id: str, post_id: str, *, title: str | None, note: str | None, due_date: datetime | None) -> dict:
        group, post = await self._own_post(user_id, group_id, post_id)
        fields: dict = {}
        change: dict = {}
        if title:
            fields["title"] = encrypt_text(post["author_id"], "group_post", title)
            change["title"] = title
        if note is not None:
            clean = note.strip() or None
            fields["note"] = encrypt_text(post["author_id"], "group_post", clean) if clean else None
            change["description"] = (f"{group['name']} · from {post.get('author_name', 'Admin')}" + (f"\n{clean}" if clean else ""))[:1000]
        if due_date is not None:
            if post.get("schedule_type", "once") != "once":
                raise BadRequest("A repeating group reminder keeps its time. Delete it and send a new one.")
            if due_date.tzinfo is None:
                due_date = due_date.replace(tzinfo=UTC)
            fields["due_date"] = due_date
            change["due_date"] = due_date
        if not change:
            raise BadRequest("Nothing to change.")
        update = TaskUpdate(**change)
        copies = await self._open_copies(post["_id"])

        async def fix(row: dict) -> None:
            await self.tasks.update(row["user_id"], str(row["_id"]), update.model_copy())

        gate = asyncio.Semaphore(FANOUT_CONCURRENCY)

        async def guarded(row: dict) -> None:
            async with gate:
                try:
                    await fix(row)
                except Exception:  # noqa: BLE001
                    log.warning("Editing one member's copy failed", exc_info=True)

        await asyncio.gather(*(guarded(r) for r in copies))
        await self.repo.update_post(post["_id"], fields)
        return await self._post_out(await self.repo.get_post(post["_id"]))

    async def delete_post(self, user_id: ObjectId, group_id: str, post_id: str) -> int:
        """Removes the post and every member's copy that is not done yet (done ones stay in their history)."""
        _, post = await self._own_post(user_id, group_id, post_id)
        copies = await self._open_copies(post["_id"])
        gate = asyncio.Semaphore(FANOUT_CONCURRENCY)

        async def drop(row: dict) -> None:
            async with gate:
                try:
                    await self.tasks.delete(row["user_id"], str(row["_id"]))
                except Exception:  # noqa: BLE001
                    log.warning("Removing one member's copy failed", exc_info=True)

        await asyncio.gather(*(drop(r) for r in copies))
        await self.repo.delete_post(post["_id"])
        return len(copies)

    # ---- reports ------------------------------------------------------------------------------------
    async def report(self, user_id: ObjectId, group_id: str, reason: str) -> None:
        group, _ = await self._group_and_role(user_id, group_id)
        await self._reports.upsert(
            group["_id"], user_id, {"reason": reason.strip()[:500], "status": "open", "group_name": group["name"], "created_at": self._now()}
        )
