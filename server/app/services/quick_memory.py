"""What quick add has learned for one person (category choices, usual times, their short forms), kept with the
account so it follows them to every browser. The client owns the format; the server only checks the size and the
outer shape, encrypts it with the person's key (same scheme as reminder text) and stores it on the user document.

Nothing here is used to make decisions on the server: the website reads it back and runs the model in the browser.
"""

import json
from typing import Any

from bson import ObjectId

from app.core.clock import now_ms
from app.core.errors import BadRequest
from utils.crypto import decrypt_text, encrypt_text

FIELD = "quick_memory"
MAX_BYTES = 96 * 1024  # a full memory (300 titles, 6 x 500 word weights) is about 50 KB
ALLOWED_KEYS = {"v", "titles", "counts", "totals", "habits", "acronyms"}


def check_memory(memory: Any) -> str:
    """The memory as compact JSON, or BadRequest when it is not the expected shape or too large."""
    if not isinstance(memory, dict) or memory.get("v") != 1:
        raise BadRequest("Unknown memory format.")
    extra = set(memory) - ALLOWED_KEYS
    if extra:
        raise BadRequest(f"Unexpected memory fields: {', '.join(sorted(extra))}.")
    for key in ("titles", "counts", "totals", "habits"):
        if key in memory and not isinstance(memory[key], dict):
            raise BadRequest(f"'{key}' must be an object.")
    if "acronyms" in memory and not (
        isinstance(memory["acronyms"], list) and all(isinstance(a, str) and len(a) <= 12 for a in memory["acronyms"])
    ):
        raise BadRequest("'acronyms' must be a list of short words.")
    raw = json.dumps(memory, ensure_ascii=False, separators=(",", ":"))
    if len(raw.encode("utf-8")) > MAX_BYTES:
        raise BadRequest("Memory is too large.")
    return raw


class QuickMemoryService:
    def __init__(self, db: Any, clock=now_ms) -> None:
        self._users = db["users"]
        self._clock = clock

    async def get(self, user_id: ObjectId) -> dict:
        doc = await self._users.find_one({"_id": user_id}, {FIELD: 1, f"{FIELD}_at": 1})
        sealed = (doc or {}).get(FIELD)
        memory = None
        if sealed:
            try:
                memory = json.loads(decrypt_text(user_id, FIELD, sealed) or "null")
            except (TypeError, ValueError):
                memory = None  # unreadable (rotated key, corrupt): the browser starts fresh and uploads again
        return {"memory": memory, "updated_at": (doc or {}).get(f"{FIELD}_at")}

    async def save(self, user_id: ObjectId, memory: Any):
        raw = check_memory(memory)
        at = self._clock()
        await self._users.update_one(
            {"_id": user_id}, {"$set": {FIELD: encrypt_text(user_id, FIELD, raw), f"{FIELD}_at": at}}
        )
        return at

    async def forget(self, user_id: ObjectId) -> None:
        await self._users.update_one({"_id": user_id}, {"$unset": {FIELD: "", f"{FIELD}_at": ""}})
