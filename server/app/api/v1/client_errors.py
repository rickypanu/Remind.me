"""/v1/client-errors: the website reports its own crashes here (no third-party service, nothing personal).

Only the message, a short stack, the page path and the browser name are kept, for 14 days (TTL index).
"""

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.api.deps import Db
from app.core.rate_limit import Limits, ip_key, limiter
from app.services import insights
from utils.timezone import now_utc

router = APIRouter(tags=["Client errors"])


class ClientError(BaseModel):
    message: str = Field(max_length=500)
    stack: str | None = Field(default=None, max_length=4000)
    path: str | None = Field(default=None, max_length=300)
    release: str | None = Field(default=None, max_length=40)


@router.post("", status_code=204, response_model=None)
@limiter.limit(Limits.admin, key_func=ip_key)
async def report_client_error(request: Request, payload: ClientError, db: Db) -> None:
    ua = (request.headers.get("user-agent") or "")[:200]
    path = (payload.path or "").split("?")[0]  # never keep query strings (tokens, codes)
    await insights.record_client_error(
        db, {"message": payload.message, "stack": payload.stack, "path": path, "release": payload.release, "ua": ua, "created_at": now_utc()}
    )
