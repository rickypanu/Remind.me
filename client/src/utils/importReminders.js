// Many reminders at once: a pasted date sheet / timetable (one reminder per line, read by quick add) or a CSV file
// with columns such as title, date, time, category. Excel / Google Sheets: "Download as CSV" first.
import { smartParse } from "./smartAdd";

const IST_OFFSET_MIN = 330;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
export const MAX_ROWS = 200;

/** Split one CSV line, respecting "quoted, values". */
export function splitCsvLine(line, sep = ",") {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === sep && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/** "2026-12-12", "12/12/2026", "12-12-26", "12 Dec 2026", "Dec 12" -> {y, m, d}; the year defaults to the next such date. */
export function parseDateCell(text, now = new Date()) {
  const s = String(text || "").trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1");
  let y, m, d;
  let r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/))) [d, m, y] = [+r[1], +r[2], r[3] ? +r[3] : null];
  else if ((r = s.match(/^(\d{1,2})\s*([a-z]{3,9})\.?,?\s*(\d{2,4})?/)) && (MONTHS[r[2].slice(0, 4)] || MONTHS[r[2].slice(0, 3)]))
    [d, m, y] = [+r[1], MONTHS[r[2].slice(0, 4)] || MONTHS[r[2].slice(0, 3)], r[3] ? +r[3] : null];
  else if ((r = s.match(/^([a-z]{3,9})\.?\s*(\d{1,2}),?\s*(\d{2,4})?/)) && (MONTHS[r[1].slice(0, 4)] || MONTHS[r[1].slice(0, 3)]))
    [m, d, y] = [MONTHS[r[1].slice(0, 4)] || MONTHS[r[1].slice(0, 3)], +r[2], r[3] ? +r[3] : null];
  else return null;
  if (y && y < 100) y += 2000;
  if (!y) {
    y = now.getFullYear();
    if (new Date(y, m - 1, d) < new Date(now.getFullYear(), now.getMonth(), now.getDate())) y += 1;
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

/** "10:30", "10am", "2:15 PM", "14.00" -> {h, min}; null when there is no time. */
export function parseTimeCell(text) {
  const s = String(text || "").trim().toLowerCase();
  const r = s.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/);
  if (!r) return null;
  let h = +r[1];
  const min = r[2] ? +r[2] : 0;
  if (r[3] === "pm" && h < 12) h += 12;
  if (r[3] === "am" && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return { h, min };
}

/** A date and time in India time as an ISO string (UTC). */
const istIso = ({ y, m, d }, { h, min }) => new Date(Date.UTC(y, m - 1, d, h, min) - IST_OFFSET_MIN * 60000).toISOString();

const HEADERS = {
  title: /^(title|task|subject|reminder|what|event|name|course|paper)$/,
  date: /^(date|day|due|due date|deadline|exam date)$/,
  time: /^(time|at|start|start time|due time)$/,
  category: /^(category|type|tag|kind)$/,
  note: /^(note|notes|description|details|venue|room)$/,
};

/**
 * One row of the preview: the payload quick add would save, or an error. `warning` rows (no date found) start
 * unticked: they are usually headings like "Mid-term date sheet".
 */
const row = (source, payload, error = null, warning = null) => ({ source, payload, error, warning, keep: !error && !warning });

function fromCsv(lines, sep, now) {
  const head = splitCsvLine(lines[0], sep).map((h) => h.toLowerCase().trim());
  const col = {};
  for (const [key, re] of Object.entries(HEADERS)) col[key] = head.findIndex((h) => re.test(h));
  if (col.title < 0 || col.date < 0) return null; // not a table we understand: treat every line as text
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line, sep);
    const title = cells[col.title] || "";
    const dateCell = cells[col.date] || "";
    if (!title.trim()) return row(line, null, "No title");
    const date = parseDateCell(dateCell, now);
    if (!date) {
      // A date in words ("next monday") still works through quick add.
      const parsed = smartParse(`${title} ${dateCell} ${col.time >= 0 ? cells[col.time] || "" : ""}`.trim(), now.getTime());
      return parsed?.payload?.due_date || parsed?.payload?.time_of_day ? row(line, parsed.payload) : row(line, null, "Date not understood");
    }
    const time = (col.time >= 0 && parseTimeCell(cells[col.time])) || { h: 9, min: 0 };
    const base = smartParse(title, now.getTime())?.payload || {};
    return row(line, {
      ...base,
      title: base.title || title.trim(),
      category: (col.category >= 0 && cells[col.category]?.trim()) || base.category || "Other",
      description: (col.note >= 0 && cells[col.note]?.trim()) || base.description || null,
      schedule_type: "once",
      due_date: istIso(date, time),
    });
  });
}

/** Read pasted text or a file's contents into preview rows (at most MAX_ROWS). */
export function readReminders(text, now = new Date()) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^[-=_*#\s]+$/.test(l));
  if (!lines.length) return [];
  const sep = lines[0].includes("\t") ? "\t" : lines[0].includes(",") ? "," : null;
  if (sep && lines.length > 1) {
    const table = fromCsv(lines.slice(0, MAX_ROWS + 1), sep, now);
    if (table) return table;
  }
  return lines.slice(0, MAX_ROWS).map((line) => {
    const parsed = smartParse(line, now.getTime());
    if (!parsed?.payload?.title) return row(line, null, "Not understood");
    const dated = (parsed.found || []).some((f) => f === "date" || f === "relative" || f === "repeat");
    if (!dated) return row(line, parsed.payload, null, "No date found");
    return row(line, parsed.payload);
  });
}
