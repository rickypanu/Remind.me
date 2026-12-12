/* Loaded into the generated service worker (vite.config.js -> workbox.importScripts).
 * Handles: push notifications (+ sound / vibration preferences), notification taps, Background Sync. */

// ---- preferences saved by the app (src/feedback/settings.js) -------------------------------------
function readSettings() {
  const fallback = { soundEffects: true, haptics: true, alertSound: 'system' };
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('remindme-sw', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('kv');
      open.onerror = () => resolve(fallback);
      open.onsuccess = () => {
        const db = open.result;
        const get = db.transaction('kv', 'readonly').objectStore('kv').get('settings');
        get.onsuccess = () => {
          db.close();
          resolve({ ...fallback, ...(get.result || {}) });
        };
        get.onerror = () => {
          db.close();
          resolve(fallback);
        };
      };
    } catch {
      resolve(fallback);
    }
  });
}

function readKv(key) {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('remindme-sw', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('kv');
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        const get = db.transaction('kv', 'readonly').objectStore('kv').get(key);
        get.onsuccess = () => {
          db.close();
          resolve(get.result ?? null);
        };
        get.onerror = () => {
          db.close();
          resolve(null);
        };
      };
    } catch {
      resolve(null);
    }
  });
}

// ---- push -------------------------------------------------------------------------------------------
// A reminder push carries: title, body, task_id, token (for the buttons), tag, url, kind (reminder | snooze |
// digest | weekly), due (ISO), minutes (left), urgent. Older servers send only title/body/task_id/token/tag.

const IST_TIME = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
const IST_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const IST_DATE = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });

/** "9:00 pm · today" / "9:00 am · tomorrow" / "9:00 am · Mon, 15 Dec" (India time) */
function dueLabel(iso) {
  const ms = Date.parse(iso || '');
  if (!Number.isFinite(ms)) return '';
  const day = (t) => IST_DAY.format(new Date(t));
  const when = day(ms) === day(Date.now()) ? 'today' : day(ms) === day(Date.now() + 864e5) ? 'tomorrow' : IST_DATE.format(new Date(ms));
  return `${IST_TIME.format(new Date(ms))} · ${when}`;
}

function maxActions() {
  try {
    return (self.Notification && self.Notification.maxActions) || 2;
  } catch {
    return 2;
  }
}

/** Show a short confirmation in place of the reminder, then clear it a few seconds later. */
async function confirmAndClear(tag, title, body) {
  await self.registration.showNotification(title, {
    body,
    icon: '/icon-192x192.png',
    badge: '/badge-96.png',
    tag: tag || undefined,
    silent: true,
  });
  await new Promise((r) => setTimeout(r, 4000));
  const shown = await self.registration.getNotifications(tag ? { tag } : undefined);
  shown.filter((n) => n.title === title).forEach((n) => n.close());
}

self.addEventListener('push', (event) => {
  let data = { title: 'Reminder', body: '' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    if (event.data) data.body = event.data.text();
  }

  event.waitUntil(
    (async () => {
      const settings = await readSettings();
      const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      const visible = windows.filter((c) => c.visibilityState === 'visible');
      const appIsOpen = visible.length > 0;
      const appIsFocused = visible.some((c) => c.focused);
      const isTask = Boolean(data.task_id && data.token);
      const urgent = Boolean(data.urgent);

      // A custom / built-in alert sound can only be played by the page itself. When the app is open,
      // let the page play it and keep the system notification silent so it isn't doubled. When the app
      // is closed the browser plays the device's normal notification sound (a platform limit).
      const pageHandlesSound = appIsOpen && settings.alertSound !== 'system';
      if (appIsOpen) {
        visible.forEach((c) => c.postMessage({ type: 'PLAY_ALERT' }));
        // The open app shows its own card with Done / Later, so the person can act without leaving it.
        if (isTask) visible.forEach((c) => c.postMessage({ type: 'REMINDER', title: data.title, body: data.body, due: data.due, task_id: data.task_id, token: data.token, url: data.url }));
      }

      const when = isTask ? dueLabel(data.due) : '';
      const body = when && !(data.body || '').includes(when) ? `${data.body}\n🕘 ${when}` : data.body;

      const actions = isTask
        ? [
            { action: 'done', title: '✓ Done' },
            { action: 'snooze10', title: '⏰ 10 min' },
            { action: 'snooze60', title: '⏰ 1 hour' },
          ].slice(0, Math.max(2, maxActions()))
        : undefined;

      await self.registration.showNotification(data.title, {
        body,
        icon: '/icon-192x192.png',
        badge: '/badge-96.png', // white mark on transparent: Android draws it in the status bar
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        timestamp: Number.isFinite(Date.parse(data.due || '')) ? Date.parse(data.due) : Date.now(),
        // urgent alerts (10 min / 1 min / due now / high priority) stay on screen until handled (desktop)
        requireInteraction: isTask && urgent && !appIsFocused,
        vibrate: settings.haptics ? (urgent ? [220, 90, 220, 90, 420] : [100, 50, 100]) : undefined,
        silent: pageHandlesSound || appIsFocused ? true : undefined,
        actions,
        data: { task_id: data.task_id, token: data.token, url: data.url || '/u', title: data.title, tag: data.tag },
      });
    })()
  );
});

async function runAction(action, info) {
  const api = await readKv('api');
  if (!api || !info?.token) return null;
  try {
    const res = await fetch(`${api}/v1/push-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: info.token, action }),
    });
    if (!res.ok) return null;
    // An open page refreshes its list (the change came from the server).
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((c) => c.postMessage({ type: 'SYNC_NOW' }));
    return (await res.json().catch(() => ({}))) || {};
  } catch {
    return null;
  }
}

/** Focus an open app window on `url` (the reminder), or open one. */
async function openApp(url) {
  const target = url || '/u';
  const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of windows) {
    if ('focus' in client) {
      client.postMessage({ type: 'OPEN_URL', url: target });
      return client.focus();
    }
  }
  return clients.openWindow(target);
}

self.addEventListener('notificationclick', (event) => {
  const info = event.notification.data || {};
  event.notification.close();
  const action = event.action;
  if (action === 'done' || action === 'snooze10' || action === 'snooze60') {
    event.waitUntil(
      (async () => {
        const result = await runAction(action, info);
        if (!result) return openApp(info.url); // offline or expired: let the person do it in the app
        const name = String(info.title || '').replace(/^❗\s*/, '').split(' · ')[0];
        if (action === 'done') return confirmAndClear(info.tag, '✓ Marked done', name);
        const again = result.until
          ? `at ${IST_TIME.format(new Date(result.until))}`
          : action === 'snooze10' ? 'in 10 minutes' : 'in 1 hour';
        return confirmAndClear(info.tag, `⏰ I'll remind you again ${again}`, name);
      })()
    );
    return;
  }
  event.waitUntil(openApp(info.url));
});

// ---- Background Sync ---------------------------------------------------------------------------------
// The page registers 'remindme-sync' while offline. When the browser sees a connection again it wakes
// this worker, which asks an open page to upload the queued changes (the page owns the login token
// and the IndexedDB logic). With no page open, the upload happens as soon as the app is opened.
self.addEventListener('sync', (event) => {
  if (event.tag !== 'remindme-sync') return;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      windows.forEach((c) => c.postMessage({ type: 'REMINDME_SYNC' }));
    })
  );
});
