"""/v1/feedback: the in-app "What's one thing that annoyed you?" answer. Signed-in only, but stored WITHOUT a user id."""

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.api.deps import Db, UserId
from app.core.rate_limit import Limits, limiter
from app.services import insights
from utils.timezone import now_utc

router = APIRouter(tags=["Feedback"])


class FeedbackIn(BaseModel):
    text: str = Field(min_length=2, max_length=600)
    path: str | None = Field(default=None, max_length=120)


@router.post("", status_code=204, response_model=None)
@limiter.limit(Limits.admin)
async def send_feedback(request: Request, payload: FeedbackIn, user_id: UserId, db: Db) -> None:
    # user_id only proves a real account sent it; it is not stored
    path = (payload.path or "").split("?")[0]
    await insights.record_feedback(db, {"text": payload.text.strip(), "path": path, "created_at": now_utc()})
