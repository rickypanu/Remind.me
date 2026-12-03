"""Phase 2: "Seen" on group reminders, who has/has not seen, a whole date sheet at once, big groups sent in the
background (idempotent, survives a crash), semester archive and the organization dashboard."""

import unittest
from datetime import timedelta

from bson import ObjectId

from app.core.errors import BadRequest, Forbidden
from app.services import groups as groups_module
from app.services.groups import GroupService
from app.services.orgs import OrgService
from schemas.task import TaskStatusUpdate
from tests.helpers import T0, new_world


async def make_user(db, name):
    uid = ObjectId()
    await db["users"].insert_one({"_id": uid, "username": name, "email": f"{name}@example.com"})
    return uid


class Phase2Tests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db, self.clock, self.tasks = new_world()
        self.groups = GroupService(self.db, self.tasks, clock=self.clock)
        self.orgs = OrgService(self.db, self.groups, clock=self.clock)
        self.cr = await make_user(self.db, "cr")
        self.ann = await make_user(self.db, "ann")
        self.raj = await make_user(self.db, "raj")
        self.org = await self.orgs.create(self.cr, "UIET", "college")
        for uid in (self.ann, self.raj):
            await self.orgs.request_join(uid, self.org["code"], None)
            await self.orgs.approve(self.cr, self.org["id"], str(uid))
        self.group = await self.orgs.create_group(self.cr, self.org["id"], "ECE B")
        for uid in (self.ann, self.raj):
            await self.orgs.join_group(uid, self.org["id"], self.group["id"])

    async def _send(self, title="Lab file", days=1):
        return await self.groups.post(self.cr, self.group["id"], title=title, due_date=T0 + timedelta(days=days), note=None, category="Assignment", author_name="cr")

    async def _copy(self, uid, title):
        return next(t for t in await self.tasks.list_all(uid) if t["title"] == title)

    async def test_seen_and_status(self):
        post = await self._send()
        ann = await self._copy(self.ann, "Lab file")
        self.assertEqual(ann["group_post_id"], post["id"])
        self.assertIsNone(ann["seen_at"])
        await self.groups.mark_seen(self.ann, ann["id"])
        await self.groups.mark_seen(self.ann, ann["id"])  # twice is fine
        await self.groups.mark_seen(self.raj, ann["id"])  # someone else's copy: nothing happens
        self.assertIsNotNone((await self._copy(self.ann, "Lab file"))["seen_at"])
        cr_copy = await self._copy(self.cr, "Lab file")
        await self.tasks.set_status(self.cr, cr_copy["id"], TaskStatusUpdate(status="completed"))
        status = await self.groups.post_status(self.cr, self.group["id"], post["id"])
        self.assertEqual([p["username"] for p in status["done"]], ["cr"])
        self.assertEqual([p["username"] for p in status["seen"]], ["ann"])
        self.assertEqual([p["username"] for p in status["not_seen"]], ["raj"])
        out = (await self.groups.posts(self.cr, self.group["id"]))[0]
        self.assertEqual((out["seen"], out["done"]), (2, 1))
        with self.assertRaises(Forbidden):
            await self.groups.post_status(self.ann, self.group["id"], post["id"])

    async def test_date_sheet_at_once(self):
        items = [
            {"title": "DBMS exam", "due_date": T0 + timedelta(days=3), "category": "Exam / Quiz"},
            {"title": "COA exam", "due_date": T0 + timedelta(days=5), "category": "Exam / Quiz"},
        ]
        posts = await self.groups.post_many(self.cr, self.group["id"], items, author_name="cr")
        self.assertEqual([p["title"] for p in posts], ["DBMS exam", "COA exam"])
        titles = sorted(t["title"] for t in await self.tasks.list_all(self.raj))
        self.assertEqual(titles, ["COA exam", "DBMS exam"])
        # one bad line: nothing is sent
        bad = items + [{"title": "Old", "due_date": T0 - timedelta(days=2)}]
        with self.assertRaises(BadRequest):
            await self.groups.post_many(self.cr, self.group["id"], bad, author_name="cr")
        self.assertEqual(len(await self.tasks.list_all(self.raj)), 2)

    async def test_big_group_goes_to_background_and_is_idempotent(self):
        old = groups_module.INLINE_FANOUT
        groups_module.INLINE_FANOUT = 1  # behave like a 400-member section
        try:
            post = await self._send("Viva")
        finally:
            groups_module.INLINE_FANOUT = old
        self.assertTrue(post["sending"])
        self.assertEqual(post["sent_to"], 1)  # the poster's own copy right away
        self.assertEqual([t["title"] for t in await self.tasks.list_all(self.ann)], [])
        # a worker died half-way: one member already has the copy
        doc = self.db["group_posts"].docs[0]
        payload = self.groups._payload(await self.groups.repo.get(doc["group_id"]), doc)
        await self.groups._give(await self.groups.repo.get(doc["group_id"]), doc, payload, self.ann)
        self.assertEqual(await self.groups.resume_fanouts(), 1)
        self.assertEqual(await self.groups.resume_fanouts(), 0)  # nothing left
        for uid in (self.cr, self.ann, self.raj):
            self.assertEqual([t["title"] for t in await self.tasks.list_all(uid)], ["Viva"])  # exactly one copy each
        out = (await self.groups.posts(self.cr, self.group["id"]))[0]
        self.assertEqual((out["sent_to"], out["sending"]), (3, False))

    async def test_archive_and_dashboard(self):
        await self._send()
        ann = await self._copy(self.ann, "Lab file")
        await self.groups.mark_seen(self.ann, ann["id"])
        stats = await self.orgs.stats(self.cr, self.org["id"])
        g = stats["groups"][0]
        self.assertEqual((g["name"], g["posts"], g["members"]), ("ECE B", 1, 3))
        self.assertAlmostEqual(g["seen_pct"], 33.3)
        self.assertEqual(g["done_pct"], 0.0)
        with self.assertRaises(Forbidden):
            await self.orgs.stats(self.ann, self.org["id"])

        self.assertEqual(await self.orgs.archive_all(self.cr, self.org["id"]), 1)
        with self.assertRaises(Forbidden):
            await self._send("After archive")
        outsider = await make_user(self.db, "new")
        await self.orgs.request_join(outsider, self.org["code"], None)
        await self.orgs.approve(self.cr, self.org["id"], str(outsider))
        with self.assertRaises(Forbidden):  # nobody joins last semester's group
            await self.orgs.join_group(outsider, self.org["id"], self.group["id"])
        self.assertTrue((await self.orgs.detail(self.cr, self.org["id"]))["groups"][0]["archived"])
        await self.orgs.archive_group(self.cr, self.org["id"], self.group["id"], False)
        await self._send("Back again")


if __name__ == "__main__":
    unittest.main()
