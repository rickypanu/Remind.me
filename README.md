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

**New database indexes** (delivery log, client errors, group posts, reports) are created automatically when the server starts.

**Backup e-mail and Sunday summary** use the existing Brevo settings (`BREVO_API_KEY`, sender). Users turn them on in Notifications.

**Admin page** at `/admin` (accounts with `is_admin: true`): delivery success per channel, browser errors, reported groups.

**Browser test.** `client/e2e/smoke.spec.js` (Playwright) — instructions at the top of the file.

## v43: Organizations (college, company, NGO)

- `/orgs`: create an organization (college, school, coaching, company, NGO, hostel, club) or ask to join one with its code
  plus a short note ("ECE 2023, roll 23101"). **Nobody gets in automatically**: an owner or admin approves or rejects
  each request (or "Approve all"). No college e-mail is needed.
- Owners and admins make the organization's groups (sections, departments, teams). Approved members join them with one
  tap; an outsider with a group code is told to ask to join the organization first.
- Reminders sent by an organization's groups carry `org_id`; the dashboard shows **All / Personal / <organization>**.
  Personal reminders are never visible to any organization.
- Everything is free; no plan or billing exists.
- New collections `orgs` and `org_members`; their indexes are created on server start.

## v44: Phase 2 for organizations

- **Seen:** a member's copy of a group reminder has a "Mark as seen" button (ticking it off counts too). The owner and
  admins see "x/y seen" and "Who has seen it?" (done / seen / not seen yet / deleted).
- **Date sheet at once:** in a group, "Many at once": paste one line per reminder, check the preview, send up to 30.
- **Big groups in the background:** above 60 copies the post is answered at once and the job `group_fanout` (every
  15 s) sends the rest. Each copy is idempotent (`client_id = grp-<post id>`), so a crash or a second server never
  makes duplicates.
- **Organization dashboard:** members, reminders sent, seen % and done % per group (7 days, 30 days, 6 months).
- **Semester rollover:** archive one group or "New semester? Archive all groups". Archived groups keep their history;
  nobody can post to or join them.

## v45: Phase 3 (company, NGO, clubs)

- **Only for chosen people:** a group reminder can go to picked members only (a task for one person or a few); the
  sender keeps a copy to track it.
- **Events with RSVP:** "It's an event": members answer Going / Maybe / Can't on their copy (answering counts as seen).
  The sender sees going / maybe counts and "Who is coming?".
- **Volunteer shifts with spots:** an event with a number of spots; "Going" is refused once they are full (atomic, so
  two people can never take the last spot), and saying "Can't" frees the spot again.
- Still everything free, no plans or billing.

## License
This project is proprietary and developed by Ricky Panu.

## Deploy (free)
See [RUN_AND_DEPLOY.md](RUN_AND_DEPLOY.md) (run locally + deploy + troubleshooting) and [DEPLOY_FREE.md](DEPLOY_FREE.md): Vercel Hobby + Render free + MongoDB Atlas M0 + UptimeRobot, no paid service.
