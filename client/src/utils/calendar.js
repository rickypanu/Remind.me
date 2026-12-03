// Put reminders into a calendar: one "Add to Google Calendar" link per reminder, and a standard .ics file
// (Google Calendar, Apple Calendar, Outlook all import it) for one reminder or many.
// Repeating reminders keep their repeat (RRULE), and every event carries a 10-minute alert.

const EVENT_MINUTES = 30;
const DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]; // the app's weekdays: 0 = Monday

const stamp = (d) => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); // 20261204T123000Z

/** The repeat rule of a reminder, or "" for a one-time reminder. */
export function rruleOf(task) {
  const until = task.ends_on ? `;UNTIL=${task.ends_on.replace(/-/g, "")}T235959Z` : "";
  if (task.schedule_type === "daily") {
    const every = Number(task.interval_days) > 1 ? `;INTERVAL=${Number(task.interval_days)}` : "";
    return `RRULE:FREQ=DAILY${every}${until}`;
  }
  if (task.schedule_type === "weekly" && task.weekdays?.length) {
    return `RRULE:FREQ=WEEKLY;BYDAY=${[...task.weekdays].sort().map((d) => DAYS[d]).join(",")}${until}`;
  }
  return "";
}

const startOf = (task) => {
  const d = new Date(task.due_date);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Link that opens Google Calendar with the event filled in. null when the reminder has no date. */
export function googleCalendarUrl(task) {
  const start = startOf(task);
  if (!start) return null;
  const end = new Date(start.getTime() + EVENT_MINUTES * 60000);
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: task.title || "Reminder",
    dates: `${stamp(start)}/${stamp(end)}`,
    details: [task.description, "Added from GetRemindMe"].filter(Boolean).join("\n\n"),
  });
  const rule = rruleOf(task);
  if (rule) q.set("recur", rule);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

// RFC 5545 text: escape \ ; , and newlines, then fold lines longer than 75 characters.
const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line) => {
  const out = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join("\r\n");
};

/** A whole calendar file with one event per dated reminder. */
export function toICS(tasks, { name = "GetRemindMe" } = {}) {
  const now = stamp(Date.now());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GetRemindMe//Reminders//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(name)}`];
  for (const t of tasks) {
    const start = startOf(t);
    if (!start) continue;
    const end = new Date(start.getTime() + EVENT_MINUTES * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${esc(t.id || t.clientId || stamp(start))}@getremindme`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(t.title || "Reminder")}`
    );
    if (t.description) lines.push(`DESCRIPTION:${esc(t.description)}`);
    if (t.category) lines.push(`CATEGORIES:${esc(t.category)}`);
    const rule = rruleOf(t);
    if (rule) lines.push(rule);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(t.title || "Reminder")}`, "TRIGGER:-PT10M", "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Save an .ics file through the browser. */
export function downloadICS(tasks, fileName = "getremindme.ics") {
  const blob = new Blob([toICS(tasks)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".ics") ? fileName : `${fileName}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
