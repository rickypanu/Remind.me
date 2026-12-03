// Sends browser crashes to our own server (POST /v1/client-errors) so they can be seen on /admin.
// No third-party service, no personal data: only the message, a trimmed stack, the page path (no query string)
// and the build. At most 5 reports per page load, and the same error only once.
import { API_ORIGIN } from "./api";

const MAX_PER_SESSION = 5;
const seen = new Set();
let sent = 0;
const RELEASE = (import.meta.env.VITE_RELEASE || import.meta.env.MODE || "web").slice(0, 40);

// Noise from browser extensions and network blips, not from our code.
const IGNORE = [/ResizeObserver loop/i, /^Script error\.?$/i, /extension:\/\//i, /Network Error/i, /Failed to fetch/i, /Load failed/i, /AbortError/i];

export function reportError(error, extra = "") {
  try {
    if (import.meta.env.DEV || sent >= MAX_PER_SESSION) return;
    const message = String(error?.message || error || "Unknown error").slice(0, 500);
    if (IGNORE.some((re) => re.test(message)) || IGNORE.some((re) => re.test(String(error?.stack || "")))) return;
    const key = message + extra;
    if (seen.has(key)) return;
    seen.add(key);
    sent += 1;
    const body = JSON.stringify({
      message: extra ? `${message} [${extra}]`.slice(0, 500) : message,
      stack: error?.stack ? String(error.stack).slice(0, 4000) : null,
      path: window.location.pathname.slice(0, 300),
      release: RELEASE,
    });
    const url = `${API_ORIGIN}/v1/client-errors`;
    // sendBeacon survives the page closing; it sends text/plain, so use fetch (JSON) when the page stays.
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    /* reporting must never break the page */
  }
}

export function installErrorReporter() {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (e) => reportError(e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => reportError(e.reason, "promise"));
}
