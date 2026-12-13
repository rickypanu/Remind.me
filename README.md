# GetRemindMe

**Developed by:** Ricky Panu

## Overview
GetRemindMe is a full-stack, student-focused reminder app. A React + Vite PWA frontend talks to a FastAPI + MongoDB backend. Quick Add turns natural language into reminders with built-in rules (no AI), and reminders are delivered through Web Push and Telegram.

## Features
* **Natural-language add:** "Remind me to revise physics every weekday at 7pm" becomes a structured reminder.
* **One-time, daily and weekly reminders:** daily and weekly reminders repeat automatically and roll forward when completed or missed.
* **Encrypted reminders:** title, description and category are encrypted at rest (AES-256-GCM, a separate key per user).
* **Content moderation:** sexual, vulgar, hateful and harmful reminders are rejected with a clear message.
* **Dark / light theme:** saved and applied on every page.
* **Responsive PWA:** hamburger menu on mobile, no horizontal scrolling, installable, with offline support.
* **SEO basics:** per-page titles and descriptions, favicon set, `robots.txt`, styled 404 page.

## Tech Stack
**Client:** React 19, Vite, Tailwind v4, react-hot-toast, vite-plugin-pwa
**Server:** FastAPI, PyMongo async (MongoDB), APScheduler, pywebpush, cryptography

## Prerequisites
* Node.js 22.12+ (see `client/.nvmrc`; Vite 8 does not run on Node 18)
* Python 3.11+ (3.13 recommended; the code uses `datetime.UTC`)
* MongoDB (free Atlas M0 cluster, or MongoDB Community on your PC)
* Telegram bot token (optional, for Telegram reminders)

## Backend setup
```bash
cd server
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m scripts.init_env        # creates .env with generated secrets
```

`init_env` fills the two required secrets for you. Check these in `.env`:
* `MONGODB_URL`, `DATABASE_NAME`, `SECRET_KEY`
* `REMINDER_ENCRYPTION_KEY` – generate with
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
  **Back it up.** Without it, stored reminders cannot be read. The server refuses to start if it is missing.

Optional: Telegram, VAPID, Brevo and `CORS_ORIGINS` (set this in production).

Run:
```bash
uvicorn main:app --reload
```

### Encrypt existing reminders (one time)
Reminders created before this update are stored as plaintext and are still readable. Encrypt them with:
```bash
python -m scripts.encrypt_existing_tasks
```

### Key rotation
Put the new key in `REMINDER_ENCRYPTION_KEY` and the old one in `REMINDER_ENCRYPTION_KEY_PREVIOUS`, then re-run the script.

### Tests
```bash
pip install -r requirements-dev.txt
pytest tests
```

## Frontend setup
```bash
cd client
npm install        # not `npm ci`: run it once and commit the refreshed package-lock.json
npm run dev        # http://localhost:5173
npm run build      # production build in dist/ (needs VITE_API_BASE_URL=https://... set; ALLOW_LOCAL_API_BUILD=1 to override)
```
Update the site URL and contact details in `client/src/config/site.js`.

## Notes on privacy
* Reminders are encrypted in the database and decrypted by the server only for the authenticated owner. The server holds the key, so this protects against database leaks and other users, not against someone with access to both the server and its key.
* No reminder text is sent to any AI service: Quick Add and notification wording are rule-based.
* Telegram and Web Push messages leave your server and contain the reminder text.

## Recurrence model
`schedule_type` is `once`, `daily` or `weekly`. `time_of_day` is `HH:MM` in IST, `weekdays` is 0 (Mon) to 6 (Sun), and `ends_on` is optional. `due_date` always holds the next occurrence in UTC.

## v41: what changed and what to set up

**Google login (Firebase).** Firebase console → create a project → Authentication → Sign-in method → enable Google →
Settings → Authorized domains → add your site's domain. Project settings → Your apps → add a Web app and copy its config.
- Website (`client/.env`): `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
- Server (Render env): `FIREBASE_PROJECT_ID` (same project id)
- Run `npm install` once in `client/` (adds the `firebase` package) and commit the updated `package-lock.json`.
Without these the "Continue with Google" button is simply hidden.

**New database indexes** (delivery log, client errors) are created automatically when the server starts.

**Backup e-mail and Sunday summary** use the existing Brevo settings (`BREVO_API_KEY`, sender). Users turn them on in Notifications.

**Admin page** at `/admin` (accounts with `is_admin: true`): delivery success per channel and browser errors.

**Browser test.** `client/e2e/smoke.spec.js` (Playwright) — instructions at the top of the file.

## v46: Groups and Organizations removed

Groups, CR posting, Organizations, Seen, events/RSVP, date-sheet sending and the dashboard switcher are gone (nobody
used them). Reminders people already got from a group stay in their list as ordinary reminders.
Optional database tidy-up (dry run first): `python -m scripts.remove_groups`, then `python -m scripts.remove_groups --apply`.

## v47: "Studio" redesign

New look across the whole website: white and soft-grey surfaces, ink, lime and lavender, pill chips with round counts,
big colour task cards with round buttons, striped progress, a week-day strip, a dark "Next up" pill and a floating dark
bottom navigation. Font: Urbanist (Google Fonts). The colours live in `client/src/studio.css` (loaded last; it re-maps
the Tailwind palette, so dark mode keeps working).

**Colour themes (v48):** Profile > Appearance > Colour theme. Each pairs a bright highlight (chips, progress, arrows, main
button in dark mode) with a card colour: Lime & Lavender (default), Peach & Plum, Mint & Ocean, Butter & Coral,
Sand & Forest, Sky & Navy, Blush & Graphite, plus Minimal black. White text on every card colour passes 4.5:1.
They reuse the old accent ids, so a colour someone picked before maps to one of these.

**Page polish (v50):** Forgot/Reset password now use the shared two-panel auth layout; Telegram setup, Report and Admin use the Studio colour cards and pill buttons; FAQ, About, Terms and Help use soft grey cards and round accordion buttons. Report colours are kept when saved as PDF. The logo keeps its original indigo (#4f46e5) tile and "Me" colour in every colour theme (v51).

**Compact UI (v53):** tighter spacing and smaller type on phones; three "at a glance" cards on the dashboard (today, next 7 days, overdue/done) that open those lists; the bottom nav is docked near the bottom edge with labels; the page colour fills the whole screen; success green and empty-state colours follow the chosen colour theme; Profile has a compact identity card in the theme colour, six stat cards, a completion-rate bar and quick-action tiles.

**Bottom bar and languages (v54):** on phones the bottom nav is docked to the screen edge and the manifest `theme_color` is the same ink colour (#1c1c1e), so the Android navigation bar under the installed app is no longer white (Chrome updates an installed app's colours on a later launch, or after reinstalling). Profile > Language is now a grid of language tiles (native script + English name, radio group with arrow keys).

**User experience (v55):** swipe a card right for Done, left for "Remind me later" (10 min, 1 hour, tonight 9 PM, tomorrow 9 AM); Done and later both have Undo. A line under the greeting shows where reminders ring (this device / Telegram) with a Test button, or asks to turn alerts on (or explains how to unblock them). Quick-add chips learn from what you add often; new accounts get student starters. After 5 finished reminders, one anonymous question: "What's one thing that annoyed you?" (`POST /v1/feedback`, kept 90 days, no user id). Admin shows a usage funnel (signed up, made a reminder, alerts on, finished one, active) counted from existing data, plus the feedback.

**Notifications (v56):** reminder pushes go out with `Urgency: high` (wakes a phone in battery saver), a TTL no longer than the alert is useful, and one `Topic` per task (an offline phone gets only the latest alert for a task). The notification shows the due time, a monochrome status-bar badge (`badge-96.png`), Done / 10 min / 1 hour buttons, stays on screen for urgent alerts, and after a button tap shows a short confirmation. Tapping it opens that reminder (`/u#task-<id>`, scrolled to and highlighted). With the app open, the reminder also appears as an in-app card with Done / 10 min. Telegram reminders get a due-time line and ✅ Done / ⏰ 10 min / ⏰ 1 hour buttons. **After deploying, run `python -m scripts.set_telegram_webhook <url>` once** so Telegram starts sending button taps (`callback_query`).

**Send an update to everyone (v57):** Admin page → write a title and a plain-text message, tick Updates page / Telegram / E-mail, "Send a test to me", then "Send to everyone". E-mails go out in the background, at most `EMAIL_BROADCAST_LIMIT` per run (default 280, for Brevo's daily cap); a paused job shows "Send to the rest". Nobody gets the same e-mail twice. Every e-mail has a one-click "Stop update e-mails" link (`/v1/email/unsubscribe`), and users can switch "Update e-mails" off in Profile → Notifications.

**Quiet sync (v58):** saving and syncing happen silently in the background. No more "Syncing…", "Changes saved to cloud", "Back online" or "Saved on this device" messages. Offline shows a small "Offline · changes are saved" label at the top that shrinks to an icon after 4 s. One quiet message appears only if changes still haven't uploaded after 3 minutes online; a change the server rejects is still reported at once. Redundant "Welcome back" / "Name updated" toasts were removed, and success toasts last 2.2 s.

## License
This project is proprietary and developed by Ricky Panu.

## Deploy (free)
See [RUN_AND_DEPLOY.md](RUN_AND_DEPLOY.md) (run locally + deploy + troubleshooting) and [DEPLOY_FREE.md](DEPLOY_FREE.md): Vercel Hobby + Render free + MongoDB Atlas M0 + UptimeRobot, no paid service.
