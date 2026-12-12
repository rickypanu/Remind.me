"""/v1/email/unsubscribe: the "Stop update e-mails" link in an update e-mail (no login: a signed per-user token).

GET  opens from the link and shows a small page.
POST is the one-click unsubscribe mail apps send (List-Unsubscribe-Post), and what the web page calls.
Only update e-mails stop; reminders and the backup e-mail are not affected.
"""

from html import escape

from fastapi import APIRouter, Query, Request
from fastapi.responses import HTMLResponse

from app.api.deps import Db
from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import Limits, ip_key, limiter
from app.services import announce
from schemas.notification import StatusResponse

router = APIRouter(tags=["E-mail preferences"])


def _page(title: str, text: str, status: int = 200) -> HTMLResponse:
    app = escape(get_settings().frontend_url.rstrip("/") + "/profile", quote=True)
    return HTMLResponse(
        f"""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)}</title>
<body style="margin:0;font-family:Arial,sans-serif;background:#f6f6f4;display:grid;place-items:center;min-height:100vh">
<main style="max-width:420px;margin:24px;background:#fff;border-radius:20px;padding:28px;text-align:center">
<h1 style="font-size:22px;margin:0 0 10px;color:#1c1c1e">{escape(title)}</h1>
<p style="color:#55555a;line-height:1.5;margin:0 0 20px">{escape(text)}</p>
<a href="{app}" style="display:inline-block;background:#1c1c1e;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">Open GetRemindMe</a>
</main></body>""",
        status_code=status,
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


@router.get("/unsubscribe", response_class=HTMLResponse, include_in_schema=False)
@limiter.limit(Limits.admin, key_func=ip_key)
async def unsubscribe_page(request: Request, db: Db, t: str = Query(min_length=20, max_length=1000)) -> HTMLResponse:
    try:
        await announce.unsubscribe(db, t)
    except AppError as exc:
        return _page("Link expired", str(getattr(exc, "detail", "") or "This link is not valid any more."), 400)
    return _page("You're unsubscribed", "You won't get update e-mails any more. Your reminders keep working as before.")


@router.post("/unsubscribe", response_model=StatusResponse)
@limiter.limit(Limits.admin, key_func=ip_key)
async def unsubscribe_one_click(request: Request, db: Db, t: str = Query(min_length=20, max_length=1000)) -> StatusResponse:
    await announce.unsubscribe(db, t)
    return StatusResponse(status="unsubscribed")
