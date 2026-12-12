"""/v1/integrations/webpush: device registration (finding S4). The service holds the rules."""

from typing import Annotated

from fastapi import APIRouter, Body, Request
from pydantic import BaseModel

from app.api.deps import Db, PushSvc, UserId
from app.core.rate_limit import Limits, limiter
from app.services import insights
from schemas.notification import PushResult, SubscriptionPayload, UnsubscribePayload

router = APIRouter(tags=["WebPush"])


@router.post("/subscribe", response_model=PushResult)
async def subscribe(payload: SubscriptionPayload, user_id: UserId, push: PushSvc) -> dict:
    return await push.subscribe(user_id, payload.subscription.to_storage())


@router.post("/unsubscribe", response_model=PushResult)
async def unsubscribe(
    user_id: UserId, push: PushSvc, payload: Annotated[UnsubscribePayload | None, Body()] = None
) -> dict:
    endpoint = None
    if payload is not None:
        endpoint = payload.endpoint or (payload.subscription or {}).get("endpoint")
    return await push.unsubscribe(user_id, endpoint)


class TestResult(BaseModel):
    push: str  # sent / skipped / failed
    telegram: str


@router.post("/test", response_model=TestResult)
@limiter.limit(Limits.telegram_link)
async def send_test(request: Request, user_id: UserId, db: Db) -> dict:
    """Send a test alert to every channel this person has set up, so they can see their settings work."""
    notifier = getattr(request.app.state, "notifier", None)
    user = await insights.load_user(db, user_id)
    if notifier is None or user is None:
        return {"push": "skipped", "telegram": "skipped"}
    title = "Test alert from GetRemindMe"
    body = "If you can see this, your reminders will reach you here."
    # Same delivery path as a real reminder (high urgency, short life), so a passing test means reminders arrive too.
    push = await notifier.send_push(
        user, title, body, data={"tag": "test", "url": "/notifications", "kind": "test", "urgent": True}, urgency="high", ttl=300
    )
    telegram = await notifier.send_telegram(user, f"<b>{title}</b>", body)
    return {"push": getattr(push, "value", str(push)), "telegram": getattr(telegram, "value", str(telegram))}
