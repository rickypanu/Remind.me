"""Organizations: approval-based joining, groups that only approved members can join, reminders tagged with the
organization, removal, leaving and handing over ownership."""

import unittest
from datetime import timedelta

from bson import ObjectId

from app.core.errors import Conflict, Forbidden, NotFound
from app.services.groups import GroupService
from app.services.orgs import OrgService
from tests.helpers import T0, new_world


async def make_user(db, name):
    uid = ObjectId()
    await db["users"].insert_one({"_id": uid, "username": name, "email": f"{name}@example.com"})
    return uid


class OrgTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db, self.clock, self.tasks = new_world()
        self.groups = GroupService(self.db, self.tasks, clock=self.clock)
        self.orgs = OrgService(self.db, self.groups, clock=self.clock)
        self.hod = await make_user(self.db, "hod")
        self.ann = await make_user(self.db, "ann")
        self.raj = await make_user(self.db, "raj")
        self.org = await self.orgs.create(self.hod, "UIET Panjab University", "college")

    async def _member(self, uid, note=None):
        await self.orgs.request_join(uid, self.org["code"], note)
        await self.orgs.approve(self.hod, self.org["id"], str(uid))

    async def test_join_needs_approval(self):
        out = await self.orgs.request_join(self.ann, self.org["code"], "ECE 2023, roll 23101")
        self.assertEqual(out["status"], "pending")
        self.assertIsNone(out["code"])  # members never see the code
        with self.assertRaises(NotFound):  # a pending person cannot open the organization
            await self.orgs.detail(self.ann, self.org["id"])
        detail = await self.orgs.detail(self.hod, self.org["id"])
        self.assertEqual([r["note"] for r in detail["requests"]], ["ECE 2023, roll 23101"])
        self.assertEqual(detail["pending_count"], 1)
        self.assertEqual(detail["member_count"], 1)
        await self.orgs.approve(self.hod, self.org["id"], str(self.ann))
        detail = await self.orgs.detail(self.ann, self.org["id"])
        self.assertEqual(detail["status"], "active")
        self.assertEqual(detail["members"], [])  # members get no contact list
        self.assertEqual((await self.orgs.detail(self.hod, self.org["id"]))["member_count"], 2)

    async def test_reject_and_cancel(self):
        await self.orgs.request_join(self.ann, self.org["code"], None)
        await self.orgs.reject(self.hod, self.org["id"], str(self.ann))
        self.assertEqual(await self.orgs.list_mine(self.ann), [])
        await self.orgs.request_join(self.raj, self.org["code"], None)
        await self.orgs.cancel_request(self.raj, self.org["id"])
        self.assertEqual(await self.orgs.list_mine(self.raj), [])
        with self.assertRaises(NotFound):
            await self.orgs.request_join(self.ann, "ZZZZZZZZ", None)

    async def test_only_admins_approve(self):
        await self._member(self.ann)
        await self.orgs.request_join(self.raj, self.org["code"], None)
        with self.assertRaises(Forbidden):
            await self.orgs.approve(self.ann, self.org["id"], str(self.raj))
        await self.orgs.set_role(self.hod, self.org["id"], str(self.ann), "admin")
        self.assertEqual(await self.orgs.approve_all(self.ann, self.org["id"]), 1)

    async def test_org_group_is_members_only_and_tags_reminders(self):
        group = await self.orgs.create_group(self.hod, self.org["id"], "ECE 7th sem B")
        self.assertEqual(group["org_id"], self.org["id"])
        # an outsider with the group code is told to ask to join the organization first
        with self.assertRaises(Forbidden):
            await self.groups.join(self.raj, group["code"])
        await self._member(self.ann)
        joined = await self.orgs.join_group(self.ann, self.org["id"], group["id"])
        self.assertEqual(joined["role"], "member")
        detail = await self.orgs.detail(self.ann, self.org["id"])
        self.assertEqual([(g["name"], g["joined"]) for g in detail["groups"]], [("ECE 7th sem B", True)])

        await self.groups.post(self.hod, group["id"], title="DBMS assignment", due_date=T0 + timedelta(days=1), note=None, category="Assignment", author_name="hod")
        mine = await self.tasks.list_all(self.ann)
        self.assertEqual([(t["title"], t["org_id"], t["group_id"]) for t in mine], [("DBMS assignment", self.org["id"], group["id"])])
        # a personal reminder carries no organization
        from schemas.task import TaskCreate

        mine = await self.tasks.create(self.ann, TaskCreate(title="Gym", category="Personal", due_date=T0 + timedelta(days=1)))
        self.assertEqual((mine["org_id"], mine["group_id"], mine["group_post_id"]), (None, None, None))

    async def test_removed_member_leaves_org_groups(self):
        group = await self.orgs.create_group(self.hod, self.org["id"], "CSE A")
        await self._member(self.ann)
        await self.orgs.join_group(self.ann, self.org["id"], group["id"])
        await self.orgs.remove(self.hod, self.org["id"], str(self.ann))
        self.assertEqual(await self.groups.list_mine(self.ann), [])
        with self.assertRaises(NotFound):
            await self.orgs.detail(self.ann, self.org["id"])

    async def test_owner_leaving_hands_over_and_delete_keeps_groups(self):
        await self._member(self.ann)
        await self.orgs.set_role(self.hod, self.org["id"], str(self.ann), "admin")
        await self.orgs.leave(self.hod, self.org["id"])
        self.assertEqual((await self.orgs.detail(self.ann, self.org["id"]))["role"], "owner")
        group = await self.orgs.create_group(self.ann, self.org["id"], "Team")
        await self.orgs.delete(self.ann, self.org["id"])
        self.assertIsNone((await self.groups.list_mine(self.ann))[0]["org_id"])
        self.assertEqual((await self.groups.list_mine(self.ann))[0]["id"], group["id"])

    async def test_new_code_and_limits(self):
        old = self.org["code"]
        fresh = await self.orgs.reset_code(self.hod, self.org["id"])
        self.assertNotEqual(fresh["code"], old)
        with self.assertRaises(NotFound):
            await self.orgs.request_join(self.ann, old, None)
        for i in range(10):  # the limit is 10 organizations per person
            await self.orgs.create(self.raj, f"Org {i}", "club")
        with self.assertRaises(Conflict):
            await self.orgs.create(self.raj, "One too many", "club")


if __name__ == "__main__":
    unittest.main()
