"""Snooze and Done buttons on a browser notification.

The service worker has no login token, so each reminder push carries a short-lived token signed for ONE task of ONE
user (``action_token``). ``POST /v1/push-actions`` checks it and snoozes or completes that task. A token can do
nothing else: it names the task, the user and its purpose, and it expires after two days.
"""

from datetime import timedelta

import jwt
from bson import ObjectId

from app.core.config import get_settings
from app.core.errors import Unauthorized
from utils.timezone import now_utc

PURPOSE = "push-action"
LIFETIME = timedelta(days=2)


def _key() -> str:
    return get_settings().secret_key.get_secret_value() + "|push-action"


def action_token(user_id, task_id) -> str:
    now = now_utc()
    claims = {"sub": str(user_id), "tid": str(task_id), "pur": PURPOSE, "iat": int(now.timestamp()), "exp": int((now + LIFETIME).timestamp())}
    return jwt.encode(claims, _key(), algorithm="HS256")


def read_action_token(token: str) -> tuple[ObjectId, str]:
    """(user id, task id) from a valid token, else Unauthorized."""
    try:
        claims = jwt.decode(token, _key(), algorithms=["HS256"], options={"require": ["exp", "sub", "tid", "pur"]})
    except jwt.PyJWTError as exc:
        raise Unauthorized("This notification has expired. Open the app instead.") from exc
    if claims.get("pur") != PURPOSE or not ObjectId.is_valid(claims.get("sub")):
        raise Unauthorized("This notification has expired. Open the app instead.")
    return ObjectId(claims["sub"]), str(claims["tid"])
