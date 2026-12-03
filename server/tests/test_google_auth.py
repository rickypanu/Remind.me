"""Google sign-in through Firebase: token checks, and account create / link."""

import time
import unittest
from unittest.mock import patch

from tests import auth_stubs  # noqa: F401  (must stay first)

import jwt  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import rsa  # noqa: E402

from app.core.errors import Unauthorized  # noqa: E402
from app.services import google_auth  # noqa: E402
from tests.fake_db import FakeDb  # noqa: E402

PROJECT = "getremindme-test"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
KEYS = {"k1": KEY.public_key()}


def token(**over):
    now = int(time.time())
    claims = {
        "iss": f"https://securetoken.google.com/{PROJECT}", "aud": PROJECT, "sub": "uid-123", "iat": now, "exp": now + 3600,
        "email": "Ann@Example.com", "email_verified": True, "name": "Ann Sharma",
    }
    claims.update(over)
    return jwt.encode(claims, KEY, algorithm="RS256", headers={"kid": over.pop("kid", "k1") if "kid" in over else "k1"})


class VerifyTests(unittest.IsolatedAsyncioTestCase):
    async def test_good_token(self):
        claims = await google_auth.verify_firebase_token(token(), PROJECT, keys=KEYS)
        self.assertEqual(claims["sub"], "uid-123")

    async def test_rejections(self):
        for bad in (token(aud="other"), token(iss="https://evil"), token(exp=int(time.time()) - 3600), token(email_verified=False), "x" * 120):
            with self.assertRaises(Unauthorized):
                await google_auth.verify_firebase_token(bad, PROJECT, keys=KEYS)
        other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        forged = jwt.encode(jwt.decode(token(), options={"verify_signature": False}), other, algorithm="RS256", headers={"kid": "k1"})
        with self.assertRaises(Unauthorized):
            await google_auth.verify_firebase_token(forged, PROJECT, keys=KEYS)


class SignInTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = FakeDb()
        from types import SimpleNamespace

        self.p1 = patch.object(google_auth, "get_settings", lambda: SimpleNamespace(firebase_project_id=PROJECT))
        self.p1.start()
        self.addCleanup(self.p1.stop)

        async def keys():
            return KEYS

        self.p2 = patch.object(google_auth, "_public_keys", keys)
        self.p2.start()
        self.addCleanup(self.p2.stop)

    async def test_new_account_then_same_account(self):
        user, _ = await google_auth.sign_in_with_google(self.db, token(), "ua")
        self.assertEqual((user["email"], user["google_uid"], user["username"]), ("ann@example.com", "uid-123", "AnnSharma"))
        again, _ = await google_auth.sign_in_with_google(self.db, token(), "ua")
        self.assertEqual(again["_id"], user["_id"])
        self.assertEqual(await self.db["users"].count_documents({}), 1)

    async def test_links_existing_email_account(self):
        await self.db["users"].insert_one({"username": "ann", "email": "ann@example.com", "password_hash": "x", "token_version": 0})
        user, _ = await google_auth.sign_in_with_google(self.db, token(), "ua")
        self.assertEqual(user["username"], "ann")
        self.assertEqual((await self.db["users"].find_one({"email": "ann@example.com"}))["google_uid"], "uid-123")


if __name__ == "__main__":
    unittest.main()
