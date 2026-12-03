"""Groups: create, join with a code, roles, a reminder posted to everyone, leaving and handing over ownership."""

import unittest
from datetime import timedelta

from bson import ObjectId

from app.core.errors import BadRequest, Forbidden, NotFound
from app.services.groups import GroupService
from tests.helpers import T0, new_world


async def make_user(db, name):
    uid = ObjectId()
    await db["users"].insert_one({"_id": uid, "username": name, "email": f"{name}@example.com"})
    return uid


class GroupTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db, self.clock, self.tasks = new_world()
        self.groups = GroupService(self.db, self.tasks, clock=self.clock)
        self.cr = await make_user(self.db, "cr")
        self.ann = await make_user(self.db, "ann")
        self.raj = await make_user(self.db, "raj")
        self.group = await self.groups.create(self.cr, "ECE 7th sem B")
        await self.groups.join(self.ann, self.group["code"])
        await self.groups.join(self.raj, self.group["code"])

    async def test_join_counts_members_once(self):
        again = await self.groups.join(self.ann, self.group["code"])
        self.assertEqual(again["role"], "member")
        detail = await self.groups.detail(self.cr, self.group["id"])
        self.assertEqual(detail["member_count"], 3)
        self.assertEqual(len(detail["members"]), 3)
        # members do not see the member list
        self.assertEqual((await self.groups.detail(self.ann, self.group["id"]))["members"], [])
        with self.assertRaises(NotFound):
            await self.groups.join(self.ann, "ZZZZZZZZ")

    async def test_post_reaches_every_member(self):
        due = T0 + timedelta(days=1)
        post = await self.groups.post(self.cr, self.group["id"], title="DBMS assignment", due_date=due, note="Upload on portal", category="Assignment", author_name="cr")
        self.assertEqual(post["sent_to"], 3)
        for uid in (self.cr, self.ann, self.raj):
            titles = [t["title"] for t in await self.tasks.list_all(uid)]
            self.assertIn("DBMS assignment", titles)
        posts = await self.groups.posts(self.raj, self.group["id"])
        self.assertEqual(posts[0]["title"], "DBMS assignment")
        self.assertEqual(posts[0]["note"], "Upload on portal")

    async def test_only_owner_and_admins_post(self):
        due = T0 + timedelta(days=1)
        with self.assertRaises(Forbidden):
            await self.groups.post(self.ann, self.group["id"], title="x", due_date=due, note=None, category="Shared", author_name="ann")
        await self.groups.set_role(self.cr, self.group["id"], str(self.ann), "admin")
        post = await self.groups.post(self.ann, self.group["id"], title="Lab viva", due_date=due, note=None, category="Shared", author_name="ann")
        self.assertEqual(post["sent_to"], 3)
        with self.assertRaises(BadRequest):
            await self.groups.post(self.cr, self.group["id"], title="old", due_date=T0 - timedelta(days=1), note=None, category="Shared", author_name="cr")

    async def test_owner_leaving_hands_over(self):
        await self.groups.set_role(self.cr, self.group["id"], str(self.raj), "admin")
        await self.groups.leave(self.cr, self.group["id"])
        detail = await self.groups.detail(self.raj, self.group["id"])
        self.assertEqual(detail["role"], "owner")
        self.assertEqual(detail["member_count"], 2)
        with self.assertRaises(NotFound):
            await self.groups.detail(self.cr, self.group["id"])

    async def test_removal_rules(self):
        with self.assertRaises(Forbidden):
            await self.groups.remove(self.ann, self.group["id"], str(self.raj))
        await self.groups.remove(self.cr, self.group["id"], str(self.raj))
        self.assertEqual(len(await self.groups.list_mine(self.raj)), 0)


if __name__ == "__main__":
    unittest.main()


class GroupPostLifecycleTests(GroupTests):
    async def test_done_count_edit_and_delete(self):
        due = T0 + timedelta(days=1)
        post = await self.groups.post(self.cr, self.group["id"], title="DBMS file", due_date=due, note=None, category="Assignment", author_name="cr")
        self.assertEqual(post["done"], 0)
        ann_task = next(t for t in await self.tasks.list_all(self.ann) if t["title"] == "DBMS file")
        from schemas.task import TaskStatusUpdate

        await self.tasks.set_status(self.ann, ann_task["id"], TaskStatusUpdate(status="completed"))
        self.assertEqual((await self.groups.posts(self.cr, self.group["id"]))[0]["done"], 1)

        edited = await self.groups.edit_post(self.cr, self.group["id"], post["id"], title="DBMS lab file", note="Bring printout", due_date=None)
        self.assertEqual(edited["title"], "DBMS lab file")
        raj_titles = [t["title"] for t in await self.tasks.list_all(self.raj)]
        self.assertIn("DBMS lab file", raj_titles)
        # Ann already ticked hers: her copy keeps the old title
        self.assertIn("DBMS file", [t["title"] for t in await self.tasks.list_all(self.ann)])

        removed = await self.groups.delete_post(self.cr, self.group["id"], post["id"])
        self.assertEqual(removed, 2)  # cr's and raj's open copies; ann's done copy stays
        self.assertNotIn("DBMS lab file", [t["title"] for t in await self.tasks.list_all(self.raj)])
        self.assertEqual(await self.groups.posts(self.cr, self.group["id"]), [])

    async def test_repeating_post(self):
        post = await self.groups.post(
            self.cr, self.group["id"], title="DSP lab", due_date=None, note=None, category="Study", author_name="cr",
            schedule_type="weekly", time_of_day="09:00", weekdays=[0],
        )
        self.assertEqual((post["schedule_type"], post["sent_to"], post["done"]), ("weekly", 3, None))
        raj = next(t for t in await self.tasks.list_all(self.raj) if t["title"] == "DSP lab")
        self.assertEqual(raj["schedule_type"], "weekly")
        with self.assertRaises(BadRequest):
            await self.groups.post(self.cr, self.group["id"], title="x", due_date=None, note=None, category="Shared", author_name="cr", schedule_type="weekly", time_of_day="09:00")

    async def test_report_and_disable(self):
        await self.groups.report(self.ann, self.group["id"], "spam links")
        await self.groups.report(self.ann, self.group["id"], "spam links again")  # one report per person
        self.assertEqual(await self.db["group_reports"].count_documents({}), 1)
        await self.groups.repo.set_disabled(ObjectId(self.group["id"]), True)
        with self.assertRaises(Forbidden):
            await self.groups.post(self.cr, self.group["id"], title="x", due_date=T0 + timedelta(days=1), note=None, category="Shared", author_name="cr")
        stranger = await make_user(self.db, "z")
        with self.assertRaises(Forbidden):
            await self.groups.join(stranger, self.group["code"])
