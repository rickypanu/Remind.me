"""Organizations: a college, company, NGO, coaching centre, hostel or club. People ask to join with the
organization's code and an admin approves them; the organization's groups are then open to its members."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

OrgType = Literal["college", "school", "coaching", "company", "ngo", "hostel", "club", "other"]
OrgRole = Literal["owner", "admin", "member"]
OrgStatus = Literal["pending", "active"]


def _clean(v: str) -> str:
    v = " ".join(v.split())
    if not v:
        raise ValueError("must not be empty")
    return v


class OrgCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=80)
    type: OrgType = "college"

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _clean(v)


class OrgRename(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=80)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _clean(v)


class OrgJoin(BaseModel):
    """Ask to join. The note tells the admin who you are: roll number, branch, team."""

    model_config = ConfigDict(extra="forbid")
    code: str = Field(min_length=4, max_length=16)
    note: str | None = Field(default=None, max_length=120)

    @field_validator("code")
    @classmethod
    def _normalise(cls, v: str) -> str:
        return v.strip().upper().replace(" ", "").replace("-", "")

    @field_validator("note")
    @classmethod
    def _note(cls, v: str | None) -> str | None:
        return " ".join(v.split()) or None if v else None


class OrgRoleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["admin", "member"]


class OrgGroupCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=60)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _clean(v)


class OrgOut(BaseModel):
    id: str
    name: str
    type: OrgType
    code: str | None = None  # only owners and admins see it (they hand it out)
    role: OrgRole
    status: OrgStatus
    member_count: int
    pending_count: int = 0  # requests waiting (owners and admins only)
    created_at: datetime
    disabled: bool = False


class OrgPerson(BaseModel):
    id: str
    username: str
    avatar_url: str | None = None
    role: OrgRole
    note: str | None = None
    since: datetime | None = None


class OrgGroupOut(BaseModel):
    id: str
    name: str
    member_count: int
    joined: bool
    role: str | None = None  # my role in the group, when joined
    archived: bool = False


class OrgDetail(OrgOut):
    groups: list[OrgGroupOut] = Field(default_factory=list)
    members: list[OrgPerson] = Field(default_factory=list)  # owners and admins only
    requests: list[OrgPerson] = Field(default_factory=list)  # owners and admins only


class ApprovedOut(BaseModel):
    approved: int


class ArchiveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    archived: bool = True


class CountOut(BaseModel):
    count: int


class OrgGroupStats(BaseModel):
    id: str
    name: str
    archived: bool = False
    members: int
    posts: int
    seen_pct: float | None = None
    done_pct: float | None = None


class OrgStats(BaseModel):
    days: int
    members: int
    pending: int
    posts: int
    seen_pct: float | None = None
    done_pct: float | None = None
    groups: list[OrgGroupStats] = Field(default_factory=list)
