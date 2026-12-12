"""Transactional e-mail through Brevo (finding S6).

Reads the API key and the sender from Settings (the sender address used to be hard-coded). Reset links are
HTML-escaped, never logged in production, and the HTTP call has a timeout so a slow provider cannot pin a worker.
"""

import html
import logging

from app.core.config import get_settings
from app.core.http import get_http_client

log = logging.getLogger("email")
BREVO_URL = "https://api.brevo.com/v3/smtp/email"


async def _send(to_email: str, subject: str, html_content: str, headers: dict | None = None) -> bool:
    settings = get_settings()
    if not settings.email_enabled:
        log.warning("E-mail is not configured (BREVO_API_KEY / EMAIL_SENDER_ADDRESS); not sending %r", subject)
        return False
    payload = {
        "sender": {"name": settings.email_sender_name, "email": str(settings.email_sender_address)},
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": html_content,
    }
    if headers:
        payload["headers"] = headers  # e.g. List-Unsubscribe for announcements
    headers = {
        "accept": "application/json",
        "api-key": settings.brevo_api_key.get_secret_value(),  # type: ignore[union-attr]
        "content-type": "application/json",
    }
    response = await get_http_client().post(BREVO_URL, headers=headers, json=payload)
    response.raise_for_status()
    return True


async def send_reset_email(to_email: str, reset_link: str, expires_minutes: int) -> bool:
    settings = get_settings()
    if not settings.email_enabled and settings.environment == "development":
        # Local development without Brevo: print the link so the flow can still be tested. Never in production.
        log.warning("DEV ONLY: password reset link for %s: %s", to_email, reset_link)
    safe_link = html.escape(reset_link, quote=True)
    return await _send(
        to_email,
        "Password Reset Request",
        f"""
        <h3>Password Reset</h3>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <p><a href="{safe_link}">Reset Password</a></p>
        <p>If you didn't request this, you can ignore this email. This link expires in {int(expires_minutes)} minutes
        and works only once.</p>
        """,
    )


async def send_success_email(to_email: str) -> bool:
    return await _send(
        to_email,
        "Password Reset Successful",
        """
        <h3>Password Changed Successfully</h3>
        <p>Your GetRemindMe account password has been successfully updated and you were signed out on every device.</p>
        <p>If you did not perform this action, please reset your password again immediately and contact support.</p>
        """,
    )


async def send_reminder_email(to_email: str, title: str, line: str, link: str) -> bool:
    """Backup for one reminder that push and Telegram could not deliver (only when the person turned it on)."""
    safe_title, safe_line, safe_link = html.escape(title), html.escape(line), html.escape(link, quote=True)
    return await _send(
        to_email,
        f"Reminder: {title[:120]}",
        f"""
        <h3 style="margin:0 0 8px">{safe_title}</h3>
        <p style="margin:0 0 16px">{safe_line}</p>
        <p><a href="{safe_link}">Open GetRemindMe</a></p>
        <p style="color:#667085;font-size:12px">You get this e-mail because browser and Telegram alerts did not reach you.
        Turn it off in Profile → Notifications.</p>
        """,
    )


async def send_weekly_summary_email(to_email: str, subject: str, body_html: str) -> bool:
    return await _send(to_email, subject, body_html)


def _paragraphs(text: str) -> str:
    """Plain text -> escaped HTML paragraphs (blank line = new paragraph, single newline = <br>)."""
    blocks = [b.strip() for b in (text or "").replace("\r\n", "\n").split("\n\n") if b.strip()]
    return "".join(
        f'<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#2b2b2f">{html.escape(b).replace(chr(10), "<br>")}</p>'
        for b in blocks
    )


def announcement_html(title: str, body: str, app_url: str, unsubscribe_url: str) -> str:
    """The update e-mail: plain text from the admin, escaped (no HTML or links can be injected), in a simple card."""
    t, app, unsub = html.escape(title), html.escape(app_url, quote=True), html.escape(unsubscribe_url, quote=True)
    return f"""<!doctype html><html><body style="margin:0;padding:0;background:#f6f6f4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f4;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">
<tr><td style="background:#1c1c1e;padding:20px 28px">
<span style="display:inline-block;width:34px;height:34px;line-height:34px;text-align:center;border-radius:10px;background:#4f46e5;color:#fff;font-weight:700;font-size:14px">RM</span>
<span style="color:#ffffff;font-size:17px;font-weight:700;vertical-align:middle;margin-left:10px">GetRemind<span style="color:#a5b4fc">Me</span></span>
</td></tr>
<tr><td style="padding:28px 28px 8px">
<p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6b6b70">What's new</p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#1c1c1e">{t}</h1>
{_paragraphs(body)}
</td></tr>
<tr><td style="padding:6px 28px 30px">
<a href="{app}" style="display:inline-block;background:#1c1c1e;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:999px">Open GetRemindMe</a>
</td></tr>
</table>
<p style="max-width:560px;margin:16px auto 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#8a8a8f;text-align:center">
You get this because you have a GetRemindMe account. Your reminders are not affected.<br>
<a href="{unsub}" style="color:#6b6b70">Stop update e-mails</a>
</p>
</td></tr></table></body></html>"""


async def send_announcement_email(to_email: str, title: str, body: str, app_url: str, unsubscribe_url: str) -> bool:
    """One update e-mail, with one-click unsubscribe headers (Gmail and Yahoo expect them on bulk mail)."""
    headers = {"List-Unsubscribe": f"<{unsubscribe_url}>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"}
    return await _send(to_email, title[:150], announcement_html(title, body, app_url, unsubscribe_url), headers=headers)
