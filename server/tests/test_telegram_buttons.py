"""Done / Snooze buttons under a Telegram reminder (callback_query)."""

import unittest
from datetime import timedelta

from tests import auth_stubs  # noqa: F401  (must stay first: it prepares the test environment)

# isort: split

from bson import ObjectId  # noqa: E402

from app.notifications.dispatch import Notifier  # noqa: E402
from app.notifications.messages import due_line, telegram_reminder_keyboard  # noqa: E402
from app.services import telegram_bot  # noqa: E402
from schemas.telegram import TgUpdate  # noqa: E402
from tests.fake_db import FakeDb  # noqa: E402
from utils.task_store import to_storage  # noqa: E402
from utils.timezone import IST, now_utc  # noqa: E402

CHAT = 4242


class FakeTelegram:
    enabled = True

    def __init__(self):
        self.answers, self.edits = [], []

    async def answer_callback(self, callback_id, text=""):
        self.answers.append(text)
        return True

    async def edit_buttons(self, chat_id, message_id, markup):
        self.edits.append((chat_id, message_id, markup))
        return True


class FakePush:
    enabled = False


def tap(data, *, chat=CHAT, sender=None):
    return TgUpdate.model_validate({
        "update_id": 9,
        "callback_query": {
            "id": "cb1",
            "from": {"id": chat if sender is None else sender},
            "data": data,
            "message": {"message_id": 77, "chat": {"id": chat, "type": "private"}},
        },
    })


class ButtonTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = FakeDb()
        self.tg = FakeTelegram()
        self.n = Notifier(self.db, self.tg, FakePush(), concurrency=2)
        self.uid = ObjectId()
        await self.db["users"].insert_one({"_id": self.uid, "telegram_chat_id": str(CHAT)})
        self.tid = ObjectId()
        doc = {"_id": self.tid, "user_id": self.uid, "status": "pending", "schedule_type": "once",
               "due_date": now_utc() + timedelta(minutes=9), "updated_at": now_utc()}
        doc.update(to_storage(self.uid, {"title": "Lab file", "description": None, "category": "Assignment"}))
        await self.db["tasks"].insert_one(doc)

    async def run_tap(self, update):
        await telegram_bot.handle_update(self.db, self.n, update, start_broadcast=lambda *a: None)

    async def task(self):
        return await self.db["tasks"].find_one({"_id": self.tid})

    async def test_done_completes_the_task_and_replaces_the_buttons(self):
        await self.run_tap(tap(f"d:{self.tid}"))
        self.assertEqual((await self.task())["status"], "completed")
        self.assertIn("done", self.tg.answers[0].lower())
        self.assertEqual(self.tg.edits[0][2]["inline_keyboard"][0][0]["text"], "✅ Done")

    async def test_snooze_sets_one_more_alert_without_moving_the_deadline(self):
        before = (await self.task())["due_date"]
        await self.run_tap(tap(f"s10:{self.tid}"))
        task = await self.task()
        self.assertEqual(task["due_date"], before)
        self.assertAlmostEqual((task["snooze_until"] - now_utc()).total_seconds(), 600, delta=5)
        self.assertIn("again at", self.tg.answers[0])

    async def test_another_chat_cannot_touch_the_task(self):
        await self.db["users"].insert_one({"_id": ObjectId(), "telegram_chat_id": "999"})
        await self.run_tap(tap(f"d:{self.tid}", chat=999))
        self.assertEqual((await self.task())["status"], "pending")
        self.assertIn("already done or was deleted", self.tg.answers[0])

    async def test_unlinked_chat_and_forged_sender_are_refused(self):
        await self.run_tap(tap(f"d:{self.tid}", chat=1234))
        await self.run_tap(tap(f"d:{self.tid}", sender=1))  # the sender is not the chat
        self.assertEqual((await self.task())["status"], "pending")
        self.assertEqual(len(self.tg.answers), 2)  # every tap is still answered (no endless spinner)

    async def test_garbage_and_noop_are_just_answered(self):
        await self.run_tap(tap("d:not-an-id"))
        await self.run_tap(tap("noop"))
        self.assertEqual(self.tg.answers, ["", ""])
        self.assertEqual(self.tg.edits, [])


class CopyTests(unittest.TestCase):
    def test_due_line_names_the_day(self):
        now = now_utc().astimezone(IST).replace(hour=10, minute=0, second=0, microsecond=0)
        self.assertEqual(due_line(now.replace(hour=21), now), "9:00 PM · Today")
        self.assertEqual(due_line(now.replace(hour=9) + timedelta(days=1), now), "9:00 AM · Tomorrow")
        self.assertRegex(due_line(now + timedelta(days=3), now), r"^10:00 AM · [A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}$")

    def test_keyboard_fits_telegram_limits(self):
        kb = telegram_reminder_keyboard(ObjectId())
        self.assertTrue(all(len(b["callback_data"]) <= 64 for b in kb["inline_keyboard"][0]))


if __name__ == "__main__":
    unittest.main()
