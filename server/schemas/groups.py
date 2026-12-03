"""Groups: a class section, a club or a hostel floor. One person (the owner, or an admin they pick) posts a reminder
and it lands in every member's own list, where they can tick, snooze or delete it like any other reminder."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Role = Literal["owner", "admin", "member"]


def _clean(v: str) -> str:
    v = " ".join(v.split())
    if not v:
        raise ValueError("must not be empty")
    return v


class GroupCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=60)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _clean(v)


class GroupJoin(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=4, max_length=16)

    @field_validator("code")
    @classmethod
    def _normalise(cls, v: str) -> str:
        return v.strip().upper().replace(" ", "").replace("-", "")


class GroupOut(BaseModel):
    id: str
    name: str
    code: str
    role: Role
    member_count: int
    created_at: datetime
    disabled: bool = False
    org_id: str | None = None  # set when the group belongs to an organization
    archived: bool = False  # last semester's group: kept for history, no new reminders


class MemberOut(BaseModel):
    id: str
    username: str
    avatar_url: str | None = None
    role: Role


class GroupDetail(GroupOut):
    members: list[MemberOut] = Field(default_factory=list)  # only filled for the owner and admins


class GroupPostRequest(BaseModel):
    """A reminder for everyone in the group: once (due_date) or repeating (daily / weekly at time_of_day)."""

    model_config = ConfigDict(extra="forbid")
    title: str = Field(min_length=1, max_length=200)
    due_date: datetime | None = None
    note: str | None = Field(default=None, max_length=500)
    category: str = Field(default="Shared", min_length=1, max_length=60)
    schedule_type: Literal["once", "daily", "weekly"] = "once"
    time_of_day: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    weekdays: list[int] = Field(default_factory=list, max_length=7)
    # "event": members answer Going / Maybe / Can't. capacity (events): spots, e.g. 10 volunteers for a shift.
    kind: Literal["reminder", "event"] = "reminder"
    capacity: int | None = Field(default=None, ge=1, le=5000)
    # Only these members (ids) get it, e.g. a task for two people in a team. Empty: everyone.
    assignees: list[str] = Field(default_factory=list, max_length=400)

    @field_validator("title", "category")
    @classmethod
    def _text(cls, v: str) -> str:
        return _clean(v)


class GroupPostEdit(BaseModel):
    """Fix a post: the change reaches every member's copy that is not done yet."""

    model_config = ConfigDict(extra="forbid")
    title: str | None = Field(default=None, min_length=1, max_length=200)
    note: str | None = Field(default=None, max_length=500)
    due_date: datetime | None = None


class GroupPostOut(BaseModel):
    id: str
    title: str
    note: str | None = None
    category: str
    due_date: datetime | None = None
    schedule_type: str = "once"
    time_of_day: str | None = None
    weekdays: list[int] = Field(default_factory=list)
    author: str
    sent_to: int
    done: int | None = None  # members who ticked it (one-time posts)
    seen: int = 0  # members who tapped "Seen" or ticked it
    sending: bool = False  # still being delivered to a big group in the background
    kind: Literal["reminder", "event"] = "reminder"
    capacity: int | None = None
    going: int = 0
    maybe: int = 0
    assigned: int | None = None  # sent to chosen people only (how many); None = everyone
    created_at: datetime


class GroupReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: str = Field(min_length=3, max_length=500)


class RoleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["admin", "member"]


class GroupPostBulk(BaseModel):
    """A whole date sheet or timetable in one go (each line becomes its own group reminder)."""

    model_config = ConfigDict(extra="forbid")
    items: list[GroupPostRequest] = Field(min_length=1, max_length=30)


class PersonRef(BaseModel):
    id: str
    username: str


class GroupPostStatus(BaseModel):
    going: list[PersonRef] = Field(default_factory=list)  # events
    maybe: list[PersonRef] = Field(default_factory=list)  # events
    declined: list[PersonRef] = Field(default_factory=list)  # events
    done: list[PersonRef] = Field(default_factory=list)
    seen: list[PersonRef] = Field(default_factory=list)
    not_seen: list[PersonRef] = Field(default_factory=list)
    removed: list[PersonRef] = Field(default_factory=list)


class SeenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task_id: str = Field(min_length=1, max_length=64)


class RsvpRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task_id: str = Field(min_length=1, max_length=64)
    answer: Literal["going", "maybe", "no"]


class RsvpOut(BaseModel):
    answer: Literal["going", "maybe", "no"]
    going: int
    capacity: int | None = None
