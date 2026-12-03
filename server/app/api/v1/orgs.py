"""/v1/orgs: organizations (college, company, NGO ...). Joining is by request + admin approval."""

from fastapi import APIRouter, Request, status

from app.api.deps import OrgSvc, UserId
from app.core.rate_limit import Limits, limiter
from schemas.auth import MessageResponse
from schemas.groups import GroupOut
from schemas.orgs import ApprovedOut, ArchiveRequest, CountOut, OrgCreate, OrgStats, OrgDetail, OrgGroupCreate, OrgJoin, OrgOut, OrgRename, OrgRoleRequest

router = APIRouter(tags=["Organizations"])


@router.get("", response_model=list[OrgOut])
async def my_orgs(user_id: UserId, orgs: OrgSvc) -> list[dict]:
    return await orgs.list_mine(user_id)


@router.post("", response_model=OrgOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(Limits.magic_add)
async def create_org(request: Request, payload: OrgCreate, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.create(user_id, payload.name, payload.type)


@router.post("/join", response_model=OrgOut)
@limiter.limit(Limits.telegram_link)  # a code can be guessed, so tries are limited per user
async def ask_to_join(request: Request, payload: OrgJoin, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.request_join(user_id, payload.code, payload.note)


@router.get("/{org_id}", response_model=OrgDetail)
async def org_detail(org_id: str, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.detail(user_id, org_id)


@router.patch("/{org_id}", response_model=OrgOut)
async def rename_org(org_id: str, payload: OrgRename, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.rename(user_id, org_id, payload.name)


@router.post("/{org_id}/code", response_model=OrgOut)
async def new_org_code(org_id: str, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.reset_code(user_id, org_id)


@router.delete("/{org_id}", response_model=MessageResponse)
async def delete_org(org_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.delete(user_id, org_id)
    return MessageResponse(message="Organization deleted.")


@router.post("/{org_id}/leave", response_model=MessageResponse)
async def leave_org(org_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.leave(user_id, org_id)
    return MessageResponse(message="You left the organization.")


@router.delete("/{org_id}/request", response_model=MessageResponse)
async def cancel_request(org_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.cancel_request(user_id, org_id)
    return MessageResponse(message="Request cancelled.")


@router.post("/{org_id}/requests/approve-all", response_model=ApprovedOut)
async def approve_all(org_id: str, user_id: UserId, orgs: OrgSvc) -> dict:
    return {"approved": await orgs.approve_all(user_id, org_id)}


@router.post("/{org_id}/requests/{member_id}/approve", response_model=MessageResponse)
async def approve(org_id: str, member_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.approve(user_id, org_id, member_id)
    return MessageResponse(message="Approved.")


@router.post("/{org_id}/requests/{member_id}/reject", response_model=MessageResponse)
async def reject(org_id: str, member_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.reject(user_id, org_id, member_id)
    return MessageResponse(message="Request rejected.")


@router.put("/{org_id}/members/{member_id}/role", response_model=MessageResponse)
async def set_role(org_id: str, member_id: str, payload: OrgRoleRequest, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.set_role(user_id, org_id, member_id, payload.role)
    return MessageResponse(message="Role updated.")


@router.delete("/{org_id}/members/{member_id}", response_model=MessageResponse)
async def remove_member(org_id: str, member_id: str, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.remove(user_id, org_id, member_id)
    return MessageResponse(message="Member removed.")


@router.post("/{org_id}/groups", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(Limits.magic_add)
async def create_org_group(request: Request, org_id: str, payload: OrgGroupCreate, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.create_group(user_id, org_id, payload.name)


@router.post("/{org_id}/groups/{group_id}/join", response_model=GroupOut)
async def join_org_group(org_id: str, group_id: str, user_id: UserId, orgs: OrgSvc) -> dict:
    return await orgs.join_group(user_id, org_id, group_id)


@router.get("/{org_id}/stats", response_model=OrgStats)
async def org_stats(org_id: str, user_id: UserId, orgs: OrgSvc, days: int = 30) -> dict:
    return await orgs.stats(user_id, org_id, max(1, min(days, 365)))


@router.post("/{org_id}/groups/{group_id}/archive", response_model=MessageResponse)
async def archive_group(org_id: str, group_id: str, payload: ArchiveRequest, user_id: UserId, orgs: OrgSvc) -> MessageResponse:
    await orgs.archive_group(user_id, org_id, group_id, payload.archived)
    return MessageResponse(message="Group archived." if payload.archived else "Group active again.")


@router.post("/{org_id}/archive-groups", response_model=CountOut)
async def archive_all_groups(org_id: str, user_id: UserId, orgs: OrgSvc) -> dict:
    return {"count": await orgs.archive_all(user_id, org_id)}
