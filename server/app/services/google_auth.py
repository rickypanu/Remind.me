"""Sign in with Google through Firebase Authentication.

The website signs the person in with Firebase (Google pop-up) and sends us the Firebase ID token. We verify it
ourselves, without the firebase-admin package (it would add ~60 MB to the server):

    * RS256 signature against Google's published certificates for Firebase ID tokens (cached per Cache-Control)
    * aud = our Firebase project id, iss = https://securetoken.google.com/<project id>
    * not expired, issued in the past, a non-empty ``sub`` (the Firebase uid)
    * a VERIFIED e-mail address (an unverified address must never take over an existing account)

Then: the account linked to that Google uid, else the account with that e-mail (now linked), else a new account.
New accounts get an unusable random password: "Forgot password" can set a real one later.
"""

import logging
import re
import secrets
import time
from datetime import UTC, datetime
from typing import Any

import jwt
from cryptography.x509 import load_pem_x509_certificate

from app.core.config import get_settings
from app.core.errors import BadRequest, Unauthorized
from app.core.http import get_http_client
from app.repositories import UserRepository
from app.services import sessions
from utils import security

log = logging.getLogger("google_auth")
CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
_cache: dict[str, Any] = {"keys": {}, "expires": 0.0}
BAD_TOKEN = "Google sign-in could not be verified. Please try again."


async def _public_keys() -> dict[str, Any]:
    if _cache["keys"] and time.time() < _cache["expires"]:
        return _cache["keys"]
    response = await get_http_client().get(CERTS_URL, timeout=10)
    response.raise_for_status()
    max_age = 3600
    match = re.search(r"max-age=(\d+)", response.headers.get("cache-control", ""))
    if match:
        max_age = int(match.group(1))
    keys = {kid: load_pem_x509_certificate(pem.encode()).public_key() for kid, pem in response.json().items()}
    _cache.update(keys=keys, expires=time.time() + max_age)
    return keys


async def verify_firebase_token(id_token: str, project_id: str, *, keys: dict | None = None) -> dict:
    """The verified claims, or Unauthorized."""
    try:
        header = jwt.get_unverified_header(id_token)
    except jwt.PyJWTError as exc:
        raise Unauthorized(BAD_TOKEN) from exc
    if header.get("alg") != "RS256" or not header.get("kid"):
        raise Unauthorized(BAD_TOKEN)
    keys = keys if keys is not None else await _public_keys()
    key = keys.get(header["kid"])
    if key is None:
        raise Unauthorized(BAD_TOKEN)
    try:
        claims = jwt.decode(
            id_token, key, algorithms=["RS256"], audience=project_id, issuer=f"https://securetoken.google.com/{project_id}",
            options={"require": ["exp", "iat", "sub", "aud", "iss"]}, leeway=60,
        )
    except jwt.PyJWTError as exc:
        raise Unauthorized(BAD_TOKEN) from exc
    if not claims.get("sub") or len(claims["sub"]) > 128:
        raise Unauthorized(BAD_TOKEN)
    if not claims.get("email") or claims.get("email_verified") is not True:
        raise Unauthorized("Your Google account's e-mail is not verified.")
    return claims


def _username_from(claims: dict) -> str:
    """A valid username (3-30 chars, no spaces or < > " ' ` &) from the Google profile name."""
    raw = claims.get("name") or claims["email"].split("@")[0]
    name = re.sub(r"[\s<>\"'`&]+", "", raw)[:30] or "Student"
    return name if len(name) >= 3 else f"{name}{secrets.randbelow(900) + 100}"


async def sign_in_with_google(db: Any, id_token: str, user_agent: str | None) -> tuple[dict, sessions.IssuedSession]:
    project_id = get_settings().firebase_project_id
    if not project_id:
        raise BadRequest("Google sign-in is not set up on this server.")
    claims = await verify_firebase_token(id_token, project_id)
    users = UserRepository(db)
    uid, email = claims["sub"], claims["email"].strip().lower()

    user = await users.get_by_google_uid(uid)
    if user is None:
        user = await users.get_by_email(email)
        if user is not None:
            await users.link_google(user["_id"], uid)
    if user is None:
        await users.create(
            {
                "username": _username_from(claims),
                "email": email,
                "password_hash": await security.ahash_password(secrets.token_urlsafe(32)),
                "google_uid": uid,
                "created_at": datetime.now(UTC),
                "token_version": 0,
            }
        )
        user = await users.get_by_email(email)
        if user is None:  # pragma: no cover - the insert above just succeeded
            raise Unauthorized(BAD_TOKEN)
    issued = await sessions.start_session(db, user, user_agent)
    return user, issued
