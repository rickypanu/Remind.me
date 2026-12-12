"""
Notification wording for Telegram (HTML) and Web Push (plain text).

All wording is fixed text built on the server (see voice.py: the user picks a tone, Friendly / Funny / Strict /
Calm, in English or Hinglish). Reminder titles and notes are only added inside the notification that is delivered to
that user; they are never sent anywhere else.
"""
from html import escape

from app.notifications.voice import Voice, digest_copy, reminder_copy

CATEGORY_EMOJIS = {
    "Assignment": "📝", "Project": "💻", "Exam / Quiz": "🎓",
    "Placement / Internship": "💼", "Extracurricular": "🏆",
    "Personal": "🌱", "Other": "📌",
}

def _get_emoji(category: str) -> str:
    return CATEGORY_EMOJIS.get(category, "⏰")


def _clean(text: str, limit: int) -> str:
    return " ".join((text or "").split())[:limit]


def _h(text: str) -> str:
    """Telegram HTML: only < > & need escaping."""
    return escape(text, quote=False)


def _titles_block(tasks: list[dict], limit: int = 8) -> str:
    """Bullet list of the user's own reminder titles, escaped for Telegram HTML."""
    lines = [f"• {escape(t.get('title', 'Task'))}" for t in tasks[:limit]]
    if len(tasks) > limit:
        lines.append(f"…and {len(tasks) - limit} more")
    return "\n".join(lines)


async def get_due_soon_copy(task_title: str, category: str = "Other", voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    """Telegram, the 1-hour reminder."""
    return get_short_reminder_copy(task_title, category, 60, html=True, voice=voice, seed=seed)


def get_short_reminder_copy(task_title: str, category: str, minutes: int, html: bool = False, voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    """Instant, fixed-text copy for every "due in N minutes / hours" reminder (no AI call = no delay, no quota).
    html=True escapes the text for Telegram's HTML parse mode."""
    emoji = _get_emoji(category)
    head, line = reminder_copy(task_title, minutes, voice, f"{seed or task_title}|{minutes}")
    if html:
        head, line = _h(head), _h(line)
    return f"{emoji} {head}", line


async def get_today_digest_copy(tasks: list[dict], hour: int, voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    head, line = digest_copy([t.get("title", "Task") for t in tasks], "today", voice, seed or f"today{hour}")
    body = f"{_h(line)}\n{_titles_block(tasks)}" if tasks else _h(line)
    return f"📋 {_h(head)}" if tasks else f"🎉 {_h(head)}", body


async def get_tomorrow_digest_copy(tasks: list[dict], voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    head, line = digest_copy([t.get("title", "Task") for t in tasks], "tomorrow", voice, seed or "tomorrow")
    body = f"{_h(line)}\n{_titles_block(tasks)}" if tasks else _h(line)
    return f"🌙 {_h(head)}", body


# ---------------------------------------------------------------------------
# Web Push copy (plain text: the browser shows it as-is, so nothing is escaped)
# ---------------------------------------------------------------------------
def get_push_due_soon_copy(task_title: str, voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    return reminder_copy(task_title, 60, voice, f"{seed or task_title}|60")


def get_push_today_copy(titles: list[str], voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    return digest_copy(titles, "today", voice, seed or "today")


def get_push_tomorrow_copy(titles: list[str], voice: Voice | None = None, seed: str = "") -> tuple[str, str]:
    return digest_copy(titles, "tomorrow", voice, seed or "tomorrow")


# ---------------------------------------------------------------------------
# Delivery details shared by the reminder jobs (push options, Telegram buttons, the "when" line)
# ---------------------------------------------------------------------------
def due_line(due, now) -> str:
    """'9:00 PM · Today' / '9:00 AM · Tomorrow' / '9:00 AM · Mon 15 Dec', India time. Plain text."""
    from utils.timezone import as_ist

    if due is None:
        return ""
    d, n = as_ist(due), as_ist(now)
    clock = d.strftime("%I:%M %p").lstrip("0")
    days = (d.date() - n.date()).days
    day = "Today" if days == 0 else "Tomorrow" if days == 1 else d.strftime("%a %d %b").replace(" 0", " ")
    return f"{clock} · {day}"


def push_reminder_extras(task: dict, left: int, token: str, *, kind: str = "reminder") -> tuple[dict, dict]:
    """(payload data, sender options) for one reminder push.

    * urgency "high" so a phone in Doze wakes for it at once;
    * TTL no longer than the alert is useful (a 10-minute alert that arrives 40 minutes late only confuses);
    * one Topic per task, so an offline phone that comes back gets the latest alert for a task, not a pile.
    """
    task_id = str(task["_id"])
    due = task.get("due_date")
    data = {
        "task_id": task_id,
        "token": token,
        "tag": f"task-{task_id}",
        "url": f"/u#task-{task_id}",
        "kind": kind,
        "minutes": int(max(0, left)),
        "category": str(task.get("category") or "Other")[:40],
        "urgent": bool(left <= 10 or task.get("priority") == "high"),
    }
    if due is not None:
        from utils.timezone import as_utc

        data["due"] = as_utc(due).isoformat().replace("+00:00", "Z")
    ttl = max(60, min(3600, int(max(left, 1)) * 60))
    return data, {"urgency": "high", "ttl": ttl, "topic": f"t{task_id}"[:32]}


def telegram_reminder_keyboard(task_id) -> dict:
    """Done / +10 min / +1 hour under a Telegram reminder (handled by the bot webhook: services/telegram_bot.py)."""
    tid = str(task_id)
    return {
        "inline_keyboard": [
            [
                {"text": "✅ Done", "callback_data": f"d:{tid}"},
                {"text": "⏰ 10 min", "callback_data": f"s10:{tid}"},
                {"text": "⏰ 1 hour", "callback_data": f"s60:{tid}"},
            ]
        ]
    }
