// "Remind me later" choices for a one-time reminder. Times are India time (IST, UTC+5:30, no daylight saving).
const IST_MS = 330 * 60 * 1000;
const MIN = 60 * 1000;

/** UTC ms of hh:mm IST on the IST calendar day of `nowMs` plus `dayOffset` days. */
function istClock(nowMs, dayOffset, h, m = 0) {
  const ist = new Date(nowMs + IST_MS);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + dayOffset, h, m) - IST_MS;
}

/**
 * The choices to show now, each { id, label, at } with `at` an ISO time.
 * "Tonight" only appears while 9 PM is still at least 30 minutes away.
 * For a reminder that is still in the future (`dueMs`), only choices AFTER it are shown (later never means earlier),
 * plus "1 day later".
 */
export function snoozeOptions(nowMs = Date.now(), dueMs = null) {
  const list = [
    { id: '10m', label: 'In 10 minutes', at: nowMs + 10 * MIN },
    { id: '1h', label: 'In 1 hour', at: nowMs + 60 * MIN },
  ];
  const tonight = istClock(nowMs, 0, 21);
  if (tonight - nowMs >= 30 * MIN) list.push({ id: 'tonight', label: 'Tonight, 9 PM', at: tonight });
  list.push({ id: 'tomorrow', label: 'Tomorrow, 9 AM', at: istClock(nowMs, 1, 9) });
  const future = Number.isFinite(dueMs) && dueMs > nowMs;
  const shown = future ? list.filter((x) => x.at > dueMs + MIN) : list;
  if (future) shown.push({ id: 'plus1d', label: '1 day later', at: dueMs + 24 * 60 * MIN });
  return shown.map((x) => ({ ...x, at: new Date(Math.round(x.at / MIN) * MIN).toISOString() }));
}
