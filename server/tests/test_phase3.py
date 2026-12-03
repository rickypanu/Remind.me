"""Phase 3: a task for chosen people only; events with Going / Maybe / Can't; volunteer shifts with limited spots."""

import unittest
from datetime import timedelta

from bson import ObjectId

from app.core.errors import BadRequest, Conflict
from app.services.groups import GroupService
from tests.helpers import T0, new_world


async def make_user(db, name):
    uid = ObjectId()
    await db["users"].insert_one({"_id": uid, "username": name, "email": f"{name}@example.com"})
    return uid


class Phase3Tests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db, self.clock, self.tasks = new_world()
        self.groups = GroupService(self.db, self.tasks, clock=self.clock)
        self.lead = await make_user(self.db, "lead")
        self.a = await make_user(self.db, "asha")
        self.b = await make_user(self.db, "bilal")
        self.c = await make_user(self.db, "chetan")
        self.group = await self.groups.create(self.lead, "Volunteers")
        for uid in (self.a, self.b, self.c):
            await self.groups.join(uid, self.group["code"])
        self.due = T0 + timedelta(days=2)

    async def _titles(self, uid):
        return [t["title"] for t in await self.tasks.list_all(uid)]

    async def _copy(self, uid, title):
        return next(t for t in await self.tasks.list_all(uid) if t["title"] == title)

    async def test_assign_to_chosen_people_only(self):
        post = await self.groups.post(
            self.lead, self.group["id"], title="Send the report", due_date=self.due, note=None, category="Work",
            author_name="lead", assignees=[str(self.a), str(self.b)],
        )
        self.assertEqual((post["sent_to"], post["assigned"]), (3, 2))  # the lead keeps a copy to track it
        self.assertEqual(await self._titles(self.a), ["Send the report"])
        self.assertEqual(await self._titles(self.c), [])
        outsider = await make_user(self.db, "outsider")
        with self.assertRaises(BadRequest):
            await self.groups.post(self.lead, self.group["id"], title="x", due_date=self.due, note=None, category="Work", author_name="lead", assignees=[str(outsider)])

    async def test_event_rsvp(self):
        post = await self.groups.post(self.lead, self.group["id"], title="Tree drive", due_date=self.due, note=None, category="Event", author_name="lead", kind="event")
        a = await self._copy(self.a, "Tree drive")
        self.assertEqual((a["group_kind"], a["rsvp"]), ("event", None))
        out = await self.groups.rsvp(self.a, a["id"], "going")
        self.assertEqual(out["going"], 1)
        await self.groups.rsvp(self.b, (await self._copy(self.b, "Tree drive"))["id"], "maybe")
        await self.groups.rsvp(self.a, a["id"], "no")  # changed her mind
        status = await self.groups.post_status(self.lead, self.group["id"], post["id"])
        self.assertEqual([p["username"] for p in status["declined"]], ["asha"])
        self.assertEqual([p["username"] for p in status["maybe"]], ["bilal"])
        self.assertEqual([p["username"] for p in status["not_seen"]], ["chetan", "lead"])
        listed = (await self.groups.posts(self.lead, self.group["id"]))[0]
        self.assertEqual((listed["kind"], listed["going"], listed["maybe"]), ("event", 0, 1))
        self.assertIsNotNone((await self._copy(self.a, "Tree drive"))["seen_at"])  # answering counts as seen

    async def test_shift_spots_fill_up(self):
        await self.groups.post(self.lead, self.group["id"], title="Food stall shift", due_date=self.due, note=None, category="Event", author_name="lead", kind="event", capacity=2)
        a, b, c = [(await self._copy(u, "Food stall shift"))["id"] for u in (self.a, self.b, self.c)]
        await self.groups.rsvp(self.a, a, "going")
        await self.groups.rsvp(self.b, b, "going")
        with self.assertRaises(Conflict):
            await self.groups.rsvp(self.c, c, "going")
        await self.groups.rsvp(self.a, a, "no")  # frees a spot
        out = await self.groups.rsvp(self.c, c, "going")
        self.assertEqual((out["going"], out["capacity"]), (2, 2))
        await self.groups.rsvp(self.c, c, "going")  # same answer twice takes no second spot
        self.assertEqual(self.db["group_posts"].docs[0]["going"], 2)

    async def test_rsvp_only_on_events(self):
        await self.groups.post(self.lead, self.group["id"], title="Plain", due_date=self.due, note=None, category="Work", author_name="lead")
        with self.assertRaises(BadRequest):
            await self.groups.rsvp(self.a, (await self._copy(self.a, "Plain"))["id"], "going")


if __name__ == "__main__":
    unittest.main()
