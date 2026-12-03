"""Response shapes for delivery stats, push actions, client errors, quick memory and the admin overview."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class OkResponse(BaseModel):
    ok: bool = True


class PushActionOut(BaseModel):
    ok: bool = True
    action: str
    until: str | None = None


class ChannelStats(BaseModel):
    attempts: int
    sent: int
    failed: int
    skipped: int
    on_time_pct: float | None = None
    median_late_s: int | None = None


class DeliveryStats(BaseModel):
    days: int
    channels: dict[str, ChannelStats]
    sent: int
    success_pct: float | None = None


class ClientErrorOut(BaseModel):
    message: str | None = None
    path: str | None = None
    release: str | None = None
    created_at: datetime | None = None


class GroupReportOut(BaseModel):
    id: str
    group_id: str
    group_name: str | None = None
    reason: str | None = None
    created_at: datetime | None = None


class AdminOverview(BaseModel):
    deliveries: DeliveryStats
    users: int
    groups: int
    client_errors: list[ClientErrorOut]
    group_reports: list[GroupReportOut]


class GroupDisabledOut(BaseModel):
    ok: bool = True
    disabled: bool


class QuickMemoryOut(BaseModel):
    memory: dict[str, Any] | None = None
    updated_at: datetime | None = None


class QuickMemorySaved(BaseModel):
    updated_at: datetime | None = None


class MagicParseOut(BaseModel):
    title: str
    description: str | None = None
    category: str
    due_date: datetime | None = None
    schedule_type: str = "once"
    time_of_day: str | None = None
    weekdays: list[int] = Field(default_factory=list)


class PublicStats(BaseModel):
    """Real, rounded numbers for the landing page (shown only once they are worth showing)."""

    students: int
    reminders_sent_30d: int
