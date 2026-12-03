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
      const appIsOpen = windows.some((c) => c.visibilityState === 'visible');

      // A custom / built-in alert sound can only be played by the page itself. When the app is open,
      // let the page play it and keep the system notification silent so it isn't doubled. When the app
      // is closed the browser plays the device's normal notification sound (a platform limit).
      const pageHandlesSound = appIsOpen && settings.alertSound !== 'system';
      if (appIsOpen) windows.forEach((c) => c.postMessage({ type: 'PLAY_ALERT' }));

      // A reminder push carries its task and a one-task token: offer Done / Snooze right on the notification.
      const actions = data.task_id && data.token
        ? [
            { action: 'done', title: 'Done ✓' },
            { action: 'snooze10', title: 'In 10 min' },
          ]
        : undefined;
      await self.registration.showNotification(data.title, {
        body: data.body,
        icon: '/icon-192x192.png',
        badge: '/icon-192x192.png',
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        vibrate: settings.haptics ? [100, 50, 100] : undefined,
        silent: pageHandlesSound ? true : undefined,
        actions,
        data: { task_id: data.task_id, token: data.token },
      });
    })()
  );
});

async function runAction(action, info) {
  const api = await readKv('api');
  if (!api || !info?.token) return false;
  try {
    const res = await fetch(`${api}/v1/push-actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: info.token, action }),
    });
    if (!res.ok) return false;
    // An open page refreshes its list (the change came from the server).
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((c) => c.postMessage({ type: 'SYNC_NOW' }));
    return true;
  } catch {
    return false;
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action;
  if (action === 'done' || action === 'snooze10' || action === 'snooze60') {
    event.waitUntil(
      (async () => {
        const ok = await runAction(action, event.notification.data);
        if (!ok) {
          // Could not reach the server (offline, expired): open the app so the person can do it there.
          const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
          if (windows[0] && 'focus' in windows[0]) return windows[0].focus();
          return clients.openWindow('/u');
        }
        return undefined;
      })()
    );
    return;
  }
  event.waitUntil(
    (async () => {
      const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if ('focus' in client) return client.focus();
      }
      return clients.openWindow('/u');
    })()
  );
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
