"""Admin "send an update to everyone" (app/services/announce.py)."""

from datetime import datetime

from pydantic import BaseModel, Field


class AnnounceIn(BaseModel):
    """Plain text only: Telegram and e-mail escape it."""

    title: str = Field(min_length=3, max_length=150)
    body: str = Field(min_length=3, max_length=5000)
    updates: bool = True
    telegram: bool = False
    email: bool = False


class AnnounceTestIn(BaseModel):
    title: str = Field(min_length=3, max_length=150)
    body: str = Field(min_length=3, max_length=5000)


class AudienceOut(BaseModel):
    email: int
    telegram: int
    email_ready: bool
    telegram_ready: bool
    email_limit: int


class AnnounceTestOut(BaseModel):
    email: str
    telegram: str


class JobIdOut(BaseModel):
    id: str


class AnnounceJobOut(BaseModel):
    id: str
    title: str
    channels: dict[str, bool] = {}
    status: str
    created_at: datetime | None = None
    finished_at: datetime | None = None
    email_total: int = 0
    email_sent: int = 0
    email_failed: int = 0
    email_left: int | None = None
    telegram_sent: int | None = None
    telegram_failed: int | None = None
    error: str | None = None
