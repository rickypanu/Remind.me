import { useEffect } from "react";
import { startSyncEngine, flushPending, syncNow } from "../offline/sync";
import { installAudioUnlock } from "../feedback/sounds";
import { feedback } from "../feedback/feedback";
import { webpushApi } from "../api";
import notify from "../utils/notify";

const IST_TIME = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });

/** A reminder push arrived while the app is open: an in-app card with Done / 10 min (same buttons as the notification). */
function showReminder(msg) {
  const act = (action) => async () => {
    try {
      const res = await webpushApi.action(msg.token, action);
      await syncNow({ force: true }).catch(() => {});
      if (action === "done") {
        feedback.completed?.();
        notify.success("Marked done. Nice work!");
      } else {
        notify.success(`I'll remind you again at ${res?.until ? IST_TIME.format(new Date(res.until)) : "in 10 minutes"}.`);
      }
    } catch (err) {
      notify.error(err, "Couldn't update that reminder. Please try again.");
    }
  };
  const when = msg.due && Number.isFinite(Date.parse(msg.due)) ? `🕘 ${IST_TIME.format(new Date(msg.due))}` : "";
  const name = String(msg.title || "").replace(/^❗\s*/, "");
  notify.reminder(name, [msg.body, when].filter(Boolean).join(" · "), [
    { label: "✓ Done", run: act("done") },
    { label: "10 min", run: act("snooze10") },
  ], { id: `remind-${msg.task_id}` });
}

/** Tap on a notification while the app is open: go to that reminder (the dashboard scrolls to #task-<id>). */
function openUrl(url) {
  if (typeof url !== "string" || !url.startsWith("/")) return;
  const target = new URL(url, window.location.origin);
  if (target.pathname === window.location.pathname) {
    if (target.hash && target.hash !== window.location.hash) window.location.hash = target.hash;
    else window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.assign(target.pathname + target.hash);
  }
}

/**
 * Renders nothing. Mounted once in App.jsx to:
 *  - start the sync engine (online / offline / visibility listeners, retries)
 *  - listen to messages from the service worker:
 *      REMINDME_SYNC -> the browser's Background Sync fired: upload now
 *      PLAY_ALERT    -> a push arrived while the app is open: play the chosen notification sound
 *      SYNC_NOW      -> Done / Snooze pressed on a notification: fetch the change
 *      REMINDER      -> a reminder arrived while the app is open: show it in the app with Done / 10 min
 *      OPEN_URL      -> a notification was tapped: go to that reminder
 *  - unlock Web Audio on the first tap (browser autoplay rules)
 */
export default function OfflineBootstrap() {
  useEffect(() => {
    installAudioUnlock();
    const stop = startSyncEngine();

    const onMessage = (event) => {
      if (event.data?.type === "REMINDME_SYNC") flushPending();
      if (event.data?.type === "PLAY_ALERT") feedback.notification();
      // Done / Snooze was pressed on a notification: the server changed the reminder, pull it now.
      if (event.data?.type === "SYNC_NOW") syncNow({ force: true }).catch(() => {});
      if (event.data?.type === "REMINDER" && event.data.token) showReminder(event.data);
      if (event.data?.type === "OPEN_URL") openUrl(event.data.url);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);

    return () => {
      stop();
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);

  return null;
}
