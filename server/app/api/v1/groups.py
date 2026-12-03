"""/v1/groups: class sections, clubs and hostel floors that share reminders."""

from fastapi import APIRouter, Request, status

from app.api.deps import CurrentUser, GroupSvc, UserId
from app.core.rate_limit import Limits, limiter
from schemas.auth import MessageResponse
from schemas.groups import (
    GroupCreate, GroupDetail, GroupJoin, GroupOut, GroupPostBulk, GroupPostEdit, GroupPostOut, GroupPostRequest, GroupPostStatus,
    GroupReport, RoleRequest, RsvpOut, RsvpRequest, SeenRequest,
)
from schemas.insights import OkResponse

router = APIRouter(tags=["Groups"])


@router.get("", response_model=list[GroupOut])
async def my_groups(user_id: UserId, groups: GroupSvc) -> list[dict]:
    return await groups.list_mine(user_id)


@router.post("", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(Limits.magic_add)
async def create_group(request: Request, payload: GroupCreate, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.create(user_id, payload.name)


@router.post("/join", response_model=GroupOut)
@limiter.limit(Limits.telegram_link)  # a code can be guessed, so tries are limited per user
async def join_group(request: Request, payload: GroupJoin, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.join(user_id, payload.code)


@router.get("/{group_id}", response_model=GroupDetail)
async def group_detail(group_id: str, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.detail(user_id, group_id)


@router.patch("/{group_id}", response_model=GroupOut)
async def rename_group(group_id: str, payload: GroupCreate, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.rename(user_id, group_id, payload.name)


@router.delete("/{group_id}", response_model=MessageResponse)
async def delete_group(group_id: str, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    await groups.delete(user_id, group_id)
    return MessageResponse(message="Group deleted.")


@router.post("/{group_id}/leave", response_model=MessageResponse)
async def leave_group(group_id: str, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    await groups.leave(user_id, group_id)
    return MessageResponse(message="You left the group.")


@router.put("/{group_id}/members/{member_id}/role", response_model=MessageResponse)
async def set_member_role(group_id: str, member_id: str, payload: RoleRequest, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    await groups.set_role(user_id, group_id, member_id, payload.role)
    return MessageResponse(message="Role updated.")


@router.delete("/{group_id}/members/{member_id}", response_model=MessageResponse)
async def remove_member(group_id: str, member_id: str, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    await groups.remove(user_id, group_id, member_id)
    return MessageResponse(message="Member removed.")


@router.get("/{group_id}/posts", response_model=list[GroupPostOut])
async def group_posts(group_id: str, user_id: UserId, groups: GroupSvc) -> list[dict]:
    return await groups.posts(user_id, group_id)


@router.post("/{group_id}/posts", response_model=GroupPostOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(Limits.magic_add)
async def post_to_group(
    request: Request, group_id: str, payload: GroupPostRequest, user: CurrentUser, user_id: UserId, groups: GroupSvc
) -> dict:
    return await groups.post(
        user_id, group_id, title=payload.title, due_date=payload.due_date, note=payload.note,
        category=payload.category, author_name=user.get("username", "Admin"),
        schedule_type=payload.schedule_type, time_of_day=payload.time_of_day, weekdays=payload.weekdays,
        kind=payload.kind, capacity=payload.capacity, assignees=payload.assignees,
    )


@router.post("/{group_id}/posts/bulk", response_model=list[GroupPostOut], status_code=status.HTTP_201_CREATED)
@limiter.limit(Limits.magic_add)
async def post_many_to_group(
    request: Request, group_id: str, payload: GroupPostBulk, user: CurrentUser, user_id: UserId, groups: GroupSvc
) -> list[dict]:
    items = [i.model_dump() for i in payload.items]
    return await groups.post_many(user_id, group_id, items, author_name=user.get("username", "Admin"))


@router.get("/{group_id}/posts/{post_id}/status", response_model=GroupPostStatus)
async def group_post_status(group_id: str, post_id: str, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.post_status(user_id, group_id, post_id)


@router.post("/seen", response_model=OkResponse)
async def mark_seen(payload: SeenRequest, user_id: UserId, groups: GroupSvc) -> dict:
    """The member tapped "Seen" on their copy of a group reminder."""
    await groups.mark_seen(user_id, payload.task_id)
    return {"ok": True}


@router.post("/rsvp", response_model=RsvpOut)
async def rsvp(payload: RsvpRequest, user_id: UserId, groups: GroupSvc) -> dict:
    """Going / Maybe / Can't on an event the group sent."""
    return await groups.rsvp(user_id, payload.task_id, payload.answer)


@router.patch("/{group_id}/posts/{post_id}", response_model=GroupPostOut)
@limiter.limit(Limits.magic_add)
async def edit_group_post(request: Request, group_id: str, post_id: str, payload: GroupPostEdit, user_id: UserId, groups: GroupSvc) -> dict:
    return await groups.edit_post(user_id, group_id, post_id, title=payload.title, note=payload.note, due_date=payload.due_date)


@router.delete("/{group_id}/posts/{post_id}", response_model=MessageResponse)
async def delete_group_post(group_id: str, post_id: str, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    removed = await groups.delete_post(user_id, group_id, post_id)
    return MessageResponse(message=f"Removed from {removed} member list(s).")


@router.post("/{group_id}/report", response_model=MessageResponse)
@limiter.limit(Limits.telegram_link)
async def report_group(request: Request, group_id: str, payload: GroupReport, user_id: UserId, groups: GroupSvc) -> MessageResponse:
    await groups.report(user_id, group_id, payload.reason)
    return MessageResponse(message="Thanks. We will look at this group.")
