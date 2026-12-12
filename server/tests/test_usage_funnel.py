"""Admin usage funnel: counted from users and tasks already stored (no tracking events)."""

import asyncio
import unittest
from datetime import timedelta

from tests import auth_stubs  # noqa: F401  (must stay first: it prepares the test environment)

# isort: split

from bson import ObjectId  # noqa: E402

from app.services.insights import admin_overview, record_feedback, usage_funnel  # noqa: E402
from tests.fake_db import FakeDb  # noqa: E402
from utils.timezone import now_utc  # noqa: E402


class UsageFunnelTests(unittest.TestCase):
    def test_counts_each_step_once_per_user(self):
        db = FakeDb()
        a, b, c = ObjectId(), ObjectId(), ObjectId()
        now = now_utc()

        async def seed():
            await db["users"].insert_one({"_id": a, "email": "a@x.in", "push_subscriptions": [{"endpoint": "e"}]})
            await db["users"].insert_one({"_id": b, "email": "b@x.in", "telegram_chat_id": "42"})
            await db["users"].insert_one({"_id": c, "email": "c@x.in", "push_subscriptions": []})
            # a: two tasks, one finished, active now; b: one open task, last touched long ago; c: nothing
            await db["tasks"].insert_one({"user_id": a, "status": "completed", "updated_at": now})
            await db["tasks"].insert_one({"user_id": a, "status": "pending", "updated_at": now})
            await db["tasks"].insert_one({"user_id": b, "status": "pending", "completed_count": 0, "updated_at": now - timedelta(days=30)})
            await db["tasks"].insert_one({"user_id": c, "status": "pending", "deleted": True, "updated_at": now - timedelta(days=30)})
            return await usage_funnel(db, 7)

        steps = {s["key"]: s["users"] for s in asyncio.run(seed())}
        self.assertEqual(steps, {"signed_up": 3, "made_reminder": 2, "alerts_on": 2, "finished_one": 1, "active": 1})

    def test_recurring_completion_counts_as_finished(self):
        db = FakeDb()
        u = ObjectId()

        async def run():
            await db["users"].insert_one({"_id": u, "email": "u@x.in"})
            await db["tasks"].insert_one({"user_id": u, "status": "pending", "completed_count": 3, "updated_at": now_utc()})
            return await usage_funnel(db, 7)

        steps = {s["key"]: s["users"] for s in asyncio.run(run())}
        self.assertEqual((steps["finished_one"], steps["alerts_on"]), (1, 0))


class FeedbackTests(unittest.TestCase):
    def test_feedback_is_stored_without_user_and_listed_newest_first(self):
        db = FakeDb()

        async def run():
            await record_feedback(db, {"text": "first", "path": "/u", "created_at": now_utc() - timedelta(minutes=5)})
            await record_feedback(db, {"text": "second", "path": "/u", "created_at": now_utc()})
            return await admin_overview(db, 7)

        overview = asyncio.run(run())
        self.assertEqual([f["text"] for f in overview["feedback"]], ["second", "first"])
        self.assertNotIn("user_id", overview["feedback"][0])


if __name__ == "__main__":
    unittest.main()
