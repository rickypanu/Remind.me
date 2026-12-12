"""The reminder jobs: due-soon reminders, today / tomorrow digests, and the missed-recurrence roll-over.

Before: ``telegram_notification.py`` and ``webpush_notification.py`` each had their own copy of every job
(finding A2). Now each job exists once and loops over the configured channels.

Delivery guarantees
    * Due-soon reminders are CLAIMED in MongoDB before sending (an atomic ``update_one`` guarded by the flag), so a
      reminder is never sent twice even with several workers. If the send fails for a TEMPORARY reason the claim is
      given back, so the next minute tries again while the grace window is still open. A crash between claim and
      send can still lose one reminder (at-most-once); that is the deliberate trade against duplicates.
    * Digests are guarded by a one-winner slot lock per (job, hour) and, for Telegram, by the same per-task flags
      as before.
    * Everything is batched (one user query per job) and bounded (``Notifier.run_bounded``).
"""

import logging
from collections import defaultdict
from datetime import timedelta
from typing import Any

from app.core.config import get_settings
from app.db.ids import to_object_id
from app.notifications.delivery_log import log_delivery
from app.notifications.dispatch import Delivery, Notifier
from app.notifications.messages import (
    due_line,
    get_due_soon_copy,
    get_push_due_soon_copy,
    get_push_today_copy,
    get_push_tomorrow_copy,
    get_short_reminder_copy,
    get_today_digest_copy,
    get_tomorrow_digest_copy,
    push_reminder_extras,
    telegram_reminder_keyboard,
)
from app.notifications.queries import find_recurring_projected_to_day, find_tasks
from app.notifications.rules import (
    REMINDER_OFFSETS,
    email_backup_offset,
    minutes_left,
    offsets_for,
    reminder_flag,
    reminder_window,
)
from app.notifications.voice import voice_of
from app.repositories import TaskRepository
from app.repositories.insights import DeliveryRepository, TaskExtrasRepository
from app.services.email import send_reminder_email
from app.services.push_actions import action_token
from utils.recurrence import MISSED_GRACE, RECURRING_TYPES, advance_after_miss
from utils.timezone import as_utc, ist_day_bounds_utc, now_ist, now_utc

log = logging.getLogger("notification_jobs")

TELEGRAM_COOLDOWN = timedelta(minutes=45)  # a digest skips tasks that got an urgent 1-hour warning this recently


# =====================================================================================================
# Due-soon reminders (1h / 10m / 1m), every minute
# =====================================================================================================
def _unclaimed(channel: str, minutes: int) -> dict:
    """Mongo condition: this channel has not announced this offset yet (incl. the pre-offset legacy flags)."""
    condition: dict[str, Any] = {reminder_flag(channel, minutes): {"$ne": True}}
    if minutes == 60:
        condition["notified_due_soon" if channel == "tele" else "notified_due_soon_web"] = {"$ne": True}
    return condition


def _claim_fields(channel: str, minutes: int, now) -> dict:
    fields: dict[str, Any] = {reminder_flag(channel, minutes): True}
    if channel == "tele" and minutes == 60:
        # Only the 1-hour reminder feeds the digest cooldown (10m / 1m must not hide tasks from digests)
        fields.update({"notified_due_soon": True, "last_notified_at": now})
    return fields


async def _remind_one(n: Notifier, task: dict, minutes: int, now, users: dict) -> None:
    user = users.get(to_object_id(task.get("user_id")))
    title = task.get("title", "Untitled Task")
    if task.get("priority") == "high":
        title = f"\u2757 {title}"
    category = task.get("category", "Other")

    results: list = []
    for channel in n.channels:
        flag = reminder_flag(channel, minutes)
        fields = _claim_fields(channel, minutes, now)
        # ATOMIC LOCK: claim the reminder in MongoDB FIRST, send only if we won the claim
        if not await TaskRepository(n.db).claim_reminder(task["_id"], flag, fields):
            continue
        if user is None:
            continue

        left = min(minutes, minutes_left(task["due_date"], now))
        voice = voice_of(user)  # the tone this person chose: Friendly, Funny, Strict or Calm
        seed = f"{task.get('_id')}|{task.get('due_date')}"
        if channel == "tele":
            if minutes == 60:
                head, line = await get_due_soon_copy(task_title=title, category=category, voice=voice, seed=seed)
            else:
                head, line = get_short_reminder_copy(title, category, left, html=True, voice=voice, seed=seed)
            when = due_line(task.get("due_date"), now)
            body = f"{line}\n🕘 <i>{when}</i>" if when else line
            delivery = await n.send_telegram(user, head, body, reply_markup=telegram_reminder_keyboard(task["_id"]))
        else:
            copy = get_push_due_soon_copy(title, voice, seed) if minutes == 60 else get_short_reminder_copy(title, category, left, voice=voice, seed=seed)
            # The notification carries the task and a short-lived signed token, so its Snooze / Done buttons work
            # from the service worker without the page being open (see app/services/push_actions.py).
            data, options = push_reminder_extras(task, left, action_token(task["user_id"], task["_id"]))
            delivery = await n.send_push(user, *copy, data=data, **options)

        results.append(delivery)
        await log_delivery(n.db, task=task, channel=channel, offset=minutes, result=delivery.value, now=now)
        if delivery is Delivery.FAILED:
            # try again next minute, if the grace window allows
            await TaskRepository(n.db).release_reminder(task["_id"], fields)

    # E-mail backup (opt-in): once per reminder, at its 10-minute alert (or the closest one), when no channel got
    # through this time. The claim makes it at-most-once even with several workers.
    if user is not None and user.get("email_backup") and user.get("email") and minutes == email_backup_offset(task):
        if results and Delivery.SENT not in results or not results and not await _already_sent(n, task, minutes):
            mail_fields = {reminder_flag("mail", minutes): True}
            if await TaskRepository(n.db).claim_reminder(task["_id"], reminder_flag("mail", minutes), mail_fields):
                left = min(minutes, minutes_left(task["due_date"], now))
                head, line = get_short_reminder_copy(task.get("title", "Reminder"), task.get("category", "Other"), left, voice=voice_of(user), seed=str(task.get("_id")))
                try:
                    ok = await send_reminder_email(user["email"], head, line, f"{get_settings().frontend_url.rstrip('/')}/u")
                except Exception:  # noqa: BLE001
                    log.warning("Backup e-mail failed", exc_info=True)
                    ok = False
                await log_delivery(n.db, task=task, channel="mail", offset=minutes, result="sent" if ok else "failed", now=now)


async def _already_sent(n: Notifier, task: dict, minutes: int) -> bool:
    """No channel was tried this minute: true when one already delivered this alert in an earlier minute."""
    return await DeliveryRepository(n.db).was_sent(task["_id"], minutes)


async def remind_upcoming_tasks(n: Notifier) -> None:
    channels = n.channels
    if not channels:
        return
    now = now_utc()
    for minutes in REMINDER_OFFSETS:
        start, end = reminder_window(now, minutes)
        query: dict[str, Any] = {"due_date": {"$gt": start, "$lte": end}, "status": {"$ne": "completed"}}
        conditions = [_unclaimed(channel, minutes) for channel in channels]
        if len(conditions) == 1:
            query.update(conditions[0])
        else:
            query["$or"] = conditions

        tasks = [t for t in await find_tasks(n.db, query) if minutes in offsets_for(t)]
        if not tasks:
            continue
        log.info("%d task(s) due in ~%d min", len(tasks), minutes)
        users = await n.load_users(task.get("user_id") for task in tasks)  # ONE query for the whole batch
        await n.run_bounded((_remind_one(n, task, minutes, now, users) for task in tasks), f"due-in-{minutes}m")


# =====================================================================================================
# Digests (today / tomorrow)
# =====================================================================================================
def _group_by_user(tasks: list[dict]) -> dict:
    grouped: dict = defaultdict(list)
    for task in tasks:
        oid = to_object_id(task.get("user_id"))
        if oid is not None:
            item = {"title": task.get("title", "Untitled Task"), "category": task.get("category", "Other")}
            grouped[oid].append(item)
    return grouped


async def _send_digest(n: Notifier, channel: str, user: dict | None, items: list[dict], when: str, hour: int) -> None:
    if user is None:
        return
    if channel == "tele":
        seed = f"{user.get('_id')}|{when}|{hour}"
        voice = voice_of(user)
        if when == "today":
            copy = await get_today_digest_copy(items, hour, voice, seed)
        else:
            copy = await get_tomorrow_digest_copy(items, voice, seed)
        await n.send_telegram(user, *copy)
    else:
        titles = [item["title"] for item in items]
        voice = voice_of(user)
        seed = f"{user.get('_id')}|{when}|{hour}"
        copy = get_push_today_copy(titles, voice, seed) if when == "today" else get_push_tomorrow_copy(titles, voice, seed)
        # One digest replaces the previous one on the device (same tag); it can wait a few hours, it is not urgent.
        await n.send_push(user, *copy, data={"tag": f"digest-{when}", "url": "/u", "kind": "digest"}, urgency="normal", ttl=3 * 3600, topic=f"digest-{when}")


async def digest_today(n: Notifier, channel: str) -> None:
    if channel not in n.channels:
        return
    now_local = now_ist()
    if not await n.claim_slot(f"digest-today-{channel}", now_local.strftime("%Y-%m-%d-%H")):
        return  # another worker already owns this hour's digest

    now = now_utc()
    start_utc, end_utc = ist_day_bounds_utc(0)  # today in IST, as UTC
    tasks = await find_tasks(
        n.db, {"due_date": {"$gte": start_utc, "$lt": end_utc}, "status": {"$ne": "completed"}}
    )

    if channel == "tele":
        # Suppress the digest for a task that got an urgent 1-hour warning within the last 45 minutes
        cooldown = now - TELEGRAM_COOLDOWN
        tasks = [t for t in tasks if not (t.get("last_notified_at") and as_utc(t["last_notified_at"]) > cooldown)]
        if tasks:  # update notification state before dispatching messages
            await TaskRepository(n.db).mark_notified([t["_id"] for t in tasks], {"last_notified_at": now})

    grouped = _group_by_user(tasks)
    users = await n.load_users(grouped)
    await n.run_bounded(
        (_send_digest(n, channel, users.get(uid), items, "today", now_local.hour) for uid, items in grouped.items()),
        f"digest-today-{channel}",
    )


async def digest_tomorrow(n: Notifier, channel: str) -> None:
    if channel not in n.channels:
        return
    now_local = now_ist()
    if not await n.claim_slot(f"digest-tomorrow-{channel}", now_local.strftime("%Y-%m-%d-%H")):
        return

    now = now_utc()
    start_utc, end_utc = ist_day_bounds_utc(1)  # tomorrow in IST, as UTC
    extra = {"notified_tomorrow_digest": {"$ne": True}} if channel == "tele" else None
    query: dict[str, Any] = {"due_date": {"$gte": start_utc, "$lt": end_utc}, "status": {"$ne": "completed"}}
    query.update(extra or {})
    tasks = await find_tasks(n.db, query)
    # Daily / weekly reminders whose NEXT occurrence is still today also happen tomorrow
    tasks += await find_recurring_projected_to_day(n.db, start_utc, extra)

    if channel == "tele" and tasks:
        await TaskRepository(n.db).mark_notified(
            [t["_id"] for t in tasks], {"notified_tomorrow_digest": True, "last_notified_at": now}
        )

    grouped = _group_by_user(tasks)
    users = await n.load_users(grouped)
    await n.run_bounded(
        (_send_digest(n, channel, users.get(uid), items, "tomorrow", now_local.hour) for uid, items in grouped.items()),
        f"digest-tomorrow-{channel}",
    )


# =====================================================================================================
# Recurring reminders that nobody completed
# =====================================================================================================
async def roll_missed_recurring_tasks(n: Notifier) -> int:
    """Roll daily / weekly reminders forward once the missed occurrence is MISSED_GRACE (3 h) old, clear their
    notification flags and count them in ``missed_count`` so tomorrow's reminders still fire on time."""
    now = now_utc()
    tasks_repo = TaskRepository(n.db)

    async def roll(task: dict) -> int:
        change = advance_after_miss(task, now)
        # Guard on the old due_date so a concurrent completion is never overwritten
        changed = await tasks_repo.apply_change(
            task["user_id"], task["_id"], change, guard={"due_date": task["due_date"]}
        )
        return 1 if changed else 0

    tasks = await tasks_repo.find_missed_recurring(now - MISSED_GRACE, RECURRING_TYPES)
    results = await n.run_bounded((roll(task) for task in tasks), "roll-missed")
    rolled = sum(r for r in results if isinstance(r, int))
    if rolled:
        log.info("Rolled %d missed recurring reminder(s) to their next occurrence", rolled)
    return rolled



# =====================================================================================================
# Snoozed reminders (the "Remind in 10 min / 1 hour" buttons), every minute
# =====================================================================================================
async def remind_snoozed(n: Notifier) -> None:
    now = now_utc()
    extras = TaskExtrasRepository(n.db)
    for task_id in await extras.snoozed_due(now):
        if not await extras.claim_snooze(task_id, now):
            continue
        tasks = await find_tasks(n.db, {"_id": task_id})
        if not tasks:
            continue
        task = tasks[0]
        users = await n.load_users([task.get("user_id")])
        user = users.get(to_object_id(task.get("user_id")))
        if user is None:
            continue
        left = minutes_left(task["due_date"], now) if task.get("due_date") and as_utc(task["due_date"]) > now else 0
        head, line = get_short_reminder_copy(task.get("title", "Reminder"), task.get("category", "Other"), left, voice=voice_of(user), seed=f"snooze|{task['_id']}")
        data, options = push_reminder_extras(task, left, action_token(task["user_id"], task["_id"]), kind="snooze")
        if "web" in n.channels:
            result = await n.send_push(user, head, line, data=data, **options)
            await log_delivery(n.db, task=task, channel="web", offset=0, result=result.value, now=now)
        if "tele" in n.channels:
            tele_head, tele_line = get_short_reminder_copy(task.get("title", "Reminder"), task.get("category", "Other"), left, html=True, voice=voice_of(user), seed=f"snooze|{task['_id']}")
            result = await n.send_telegram(user, tele_head, tele_line, reply_markup=telegram_reminder_keyboard(task["_id"]))
            await log_delivery(n.db, task=task, channel="tele", offset=0, result=result.value, now=now)


# =====================================================================================================
# Weekly summary, Sunday evening (opt-out in Notifications)
# =====================================================================================================
async def weekly_summary(n: Notifier) -> None:
    now_local = now_ist()
    if not await n.claim_slot("weekly-summary", now_local.strftime("%G-W%V")):
        return
    now = now_utc()
    week_ago, week_ahead = now - timedelta(days=7), now + timedelta(days=7)
    done = await find_tasks(n.db, {"status": "completed", "completed_at": {"$gte": week_ago}})
    missed = await find_tasks(n.db, {"status": {"$ne": "completed"}, "due_date": {"$gte": week_ago, "$lt": now}})
    coming = await find_tasks(n.db, {"status": {"$ne": "completed"}, "due_date": {"$gte": now, "$lt": week_ahead}})
    per: dict = defaultdict(lambda: {"done": 0, "missed": 0, "coming": []})
    for t in done:
        per[to_object_id(t.get("user_id"))]["done"] += 1
    for t in missed:
        per[to_object_id(t.get("user_id"))]["missed"] += 1
    for t in coming:
        per[to_object_id(t.get("user_id"))]["coming"].append(t)
    per.pop(None, None)
    users = await n.load_users(per)

    async def one(uid, s) -> None:
        user = users.get(uid)
        if user is None or user.get("weekly_summary") is False:
            return
        total = s["done"] + s["missed"]
        if not total and not s["coming"]:
            return
        head = "Your week"
        line = f"Done {s['done']} of {total} last week." if total else "A fresh week."
        if s["coming"]:
            nxt = sorted(s["coming"], key=lambda t: as_utc(t["due_date"]))[:3]
            line += f" {len(s['coming'])} due this week: " + ", ".join(t.get("title", "Task") for t in nxt) + ("…" if len(s["coming"]) > 3 else "")
        if "web" in n.channels:
            await n.send_push(user, head, line, data={"tag": "weekly", "url": "/report", "kind": "weekly"}, urgency="low", ttl=12 * 3600, topic="weekly")
        if "tele" in n.channels:
            await n.send_telegram(user, f"<b>{head}</b>", line.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))

    await n.run_bounded((one(uid, s) for uid, s in per.items()), "weekly-summary")

