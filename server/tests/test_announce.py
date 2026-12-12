"""Admin "send an update to everyone": Updates page, Telegram, e-mail (capped, resumable, unsubscribable)."""

import unittest
from types import SimpleNamespace
from unittest.mock import patch

from tests import auth_stubs  # noqa: F401  (must stay first: it prepares the test environment)

# isort: split

from bson import ObjectId  # noqa: E402

from app.core.errors import BadRequest, Conflict  # noqa: E402
from app.integrations.telegram import Outcome  # noqa: E402
from app.notifications.dispatch import Notifier  # noqa: E402
from app.services import announce  # noqa: E402
from app.services.email import announcement_html  # noqa: E402
from tests.fake_db import FakeDb  # noqa: E402

API = "https://api.example.com"


class FakeTelegram:
    enabled = True

    def __init__(self):
        self.sent = []

    async def send_plain(self, chat_id, title, body=""):
        self.sent.append((str(chat_id), title, body))
        return Outcome.SENT


class FakePush:
    enabled = False


_REAL = announce.get_settings()


def settings(limit=280, email=True):
    real = _REAL
    return SimpleNamespace(
        email_enabled=email, email_broadcast_limit=limit, frontend_url="https://app.example.com",
        secret_key=real.secret_key,
    )


class AnnounceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = FakeDb()
        self.tg = FakeTelegram()
        self.n = Notifier(self.db, self.tg, FakePush(), concurrency=4)
        self.admin = {"_id": ObjectId(), "email": "admin@x.in", "telegram_chat_id": "1"}
        await self.db["users"].insert_one(dict(self.admin))
        for i in range(5):
            await self.db["users"].insert_one({"_id": ObjectId(), "email": f"u{i}@x.in", "telegram_chat_id": f"c{i}" if i < 2 else None})
        await self.db["users"].insert_one({"_id": ObjectId(), "email": "no@x.in", "email_updates": False})
        await self.db["users"].insert_one({"_id": ObjectId(), "email": ""})
        self.mails = []

        async def fake_mail(to, title, body, app_url, unsub):
            self.mails.append((to, title, unsub))
            return True

        p1 = patch.object(announce, "send_announcement_email", fake_mail)
        p1.start()
        self.addCleanup(p1.stop)
        self.set_settings()

    def set_settings(self, **kw):
        p = patch.object(announce, "get_settings", lambda: settings(**kw))
        p.start()
        self.addCleanup(p.stop)

    async def job(self, job_id):
        return announce.public_job(await self.db["broadcast_jobs"].find_one({"_id": job_id}))

    async def test_sends_everywhere_once_and_skips_opted_out(self):
        jid = await announce.start(self.db, self.n, self.admin, "Big update", "New look!\n\nTry it.", {"updates": True, "telegram": True, "email": True})
        await announce.run_job(self.db, self.n, jid, API)
        job = await self.job(jid)
        self.assertEqual((job["status"], job["email_sent"], job["email_total"]), ("done", 6, 6))  # admin + 5 users
        self.assertNotIn("no@x.in", [m[0] for m in self.mails])
        self.assertEqual(job["telegram_sent"], 3)  # admin + 2 linked chats
        self.assertEqual(len(await self.db["updates"].find({}).to_list(10)), 1)
        await announce.run_job(self.db, self.n, jid, API)  # running again sends nothing new
        self.assertEqual(len(self.mails), 6)

    async def test_cap_pauses_and_resume_sends_the_rest_without_repeats(self):
        self.set_settings(limit=4)
        jid = await announce.start(self.db, self.n, self.admin, "Big update", "Body text", {"updates": False, "email": True})
        await announce.run_job(self.db, self.n, jid, API)
        job = await self.job(jid)
        self.assertEqual((job["status"], job["email_sent"], job["email_left"]), ("paused", 4, 2))
        await announce.resume(self.db, str(jid))
        await announce.run_job(self.db, self.n, jid, API)
        job = await self.job(jid)
        self.assertEqual((job["status"], job["email_sent"]), ("done", 6))
        self.assertEqual(len({m[0] for m in self.mails}), 6)  # nobody twice

    async def test_one_job_at_a_time_and_email_must_be_configured(self):
        jid = await announce.start(self.db, self.n, self.admin, "One", "Body text", {"email": True})
        await self.db["broadcast_jobs"].update_one({"_id": jid}, {"$set": {"status": "sending"}})
        with self.assertRaises(Conflict):
            await announce.start(self.db, self.n, self.admin, "Two", "Body text", {"email": True})
        self.set_settings(email=False)
        await self.db["broadcast_jobs"].update_one({"_id": jid}, {"$set": {"status": "done"}})
        with self.assertRaises(BadRequest):
            await announce.start(self.db, self.n, self.admin, "Two", "Body text", {"email": True})
        with self.assertRaises(BadRequest):
            await announce.start(self.db, self.n, self.admin, "Two", "Body text", {"updates": False})

    async def test_unsubscribe_link_works_only_for_its_user(self):
        jid = await announce.start(self.db, self.n, self.admin, "Big update", "Body text", {"updates": False, "email": True})
        await announce.run_job(self.db, self.n, jid, API)
        to, _, link = next(m for m in self.mails if m[0] == "u3@x.in")
        self.assertTrue(link.startswith(f"{API}/v1/email/unsubscribe?t="))
        await announce.unsubscribe(self.db, link.split("t=", 1)[1])
        self.assertIs((await self.db["users"].find_one({"email": "u3@x.in"}))["email_updates"], False)
        self.assertNotEqual((await self.db["users"].find_one({"email": "u2@x.in"})).get("email_updates"), False)
        with self.assertRaises(BadRequest):
            await announce.unsubscribe(self.db, "x" * 40)

    async def test_test_send_goes_only_to_the_admin(self):
        result = await announce.send_test(self.db, self.n, self.admin, "Preview", "Body text", API)
        self.assertEqual(result, {"email": "sent", "telegram": "sent"})
        self.assertEqual([m[0] for m in self.mails], ["admin@x.in"])
        self.assertEqual([s[0] for s in self.tg.sent], ["1"])


class TemplateTests(unittest.TestCase):
    def test_text_is_escaped_and_paragraphs_kept(self):
        page = announcement_html("<b>Hi</b>", 'Line one\nline two\n\n<script>x</script> <a href="evil">', "https://a", "https://u")
        self.assertNotIn("<script>", page)
        self.assertNotIn('href="evil"', page)
        self.assertIn("&lt;b&gt;Hi&lt;/b&gt;", page)
        self.assertIn("Line one<br>line two", page)
        self.assertIn('href="https://u"', page)


if __name__ == "__main__":
    unittest.main()
