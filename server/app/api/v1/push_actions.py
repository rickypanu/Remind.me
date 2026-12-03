"""/v1/push-actions: the Snooze and Done buttons of a reminder notification (no login: a per-task signed token)."""

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from app.api.deps import Db, TaskSvc
from app.core.rate_limit import Limits, limiter
from app.services import insights
from app.services.push_actions import read_action_token
from schemas.insights import PushActionOut
from schemas.task import TaskStatusUpdate

router = APIRouter(tags=["Push actions"])
SNOOZE_MINUTES = {"snooze10": 10, "snooze60": 60}


class PushAction(BaseModel):
    token: str = Field(min_length=20, max_length=2000)
    action: Literal["done", "snooze10", "snooze60"]


@router.post("", response_model=PushActionOut)
@limiter.limit(Limits.magic_add)
async def push_action(request: Request, payload: PushAction, db: Db, tasks: TaskSvc) -> dict:
    user_id, task_id = read_action_token(payload.token)
    if payload.action == "done":
        await tasks.set_status(user_id, task_id, TaskStatusUpdate(status="completed"))
        return {"ok": True, "action": "done"}
    until = await insights.snooze(db, user_id, task_id, SNOOZE_MINUTES[payload.action])
    return {"ok": True, "action": payload.action, "until": until}
