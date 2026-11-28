"""Quick-add memory: stored encrypted on the user, read back as it was saved, size and shape checked, forgettable."""

import unittest

from bson import ObjectId

from app.core.errors import BadRequest
from app.services.quick_memory import FIELD, MAX_BYTES, QuickMemoryService
from tests.fake_db import FakeDb

MEMORY = {"v": 1, "titles": {"dbms lab file": "Assignment"}, "counts": {}, "totals": {}, "habits": {"gym": {"h": 6, "m": 0, "n": 2}}, "acronyms": ["DBMS"]}


class QuickMemoryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = FakeDb()
        self.uid = ObjectId()
        await self.db["users"].insert_one({"_id": self.uid, "username": "ann", "email": "ann@example.com"})
        self.svc = QuickMemoryService(self.db)

    async def test_empty_by_default(self):
        self.assertIsNone((await self.svc.get(self.uid))["memory"])

    async def test_round_trip_is_encrypted_at_rest(self):
        await self.svc.save(self.uid, MEMORY)
        stored = (await self.db["users"].find_one({"_id": self.uid}))[FIELD]
        self.assertNotIn("dbms", stored)
        self.assertEqual((await self.svc.get(self.uid))["memory"], MEMORY)

    async def test_forget(self):
        await self.svc.save(self.uid, MEMORY)
        await self.svc.forget(self.uid)
        self.assertIsNone((await self.svc.get(self.uid))["memory"])

    async def test_rejects_bad_shape_and_size(self):
        for bad in (None, [], {"v": 2}, {"v": 1, "titles": []}, {"v": 1, "secret": 1}, {"v": 1, "acronyms": ["x" * 40]}):
            with self.assertRaises(BadRequest):
                await self.svc.save(self.uid, bad)
        with self.assertRaises(BadRequest):
            await self.svc.save(self.uid, {"v": 1, "titles": {str(i): "x" * 100 for i in range(MAX_BYTES // 100)}})


if __name__ == "__main__":
    unittest.main()
