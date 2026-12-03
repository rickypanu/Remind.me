import { describe, expect, it } from "vitest";
import { parseDateCell, parseTimeCell, readReminders, splitCsvLine } from "./importReminders";

const now = new Date("2026-12-03T10:00:00+05:30");

describe("import reminders", () => {
  it("reads cells", () => {
    expect(splitCsvLine('"Computer Organization, Arch",15-12-26,2 PM')).toEqual(["Computer Organization, Arch", "15-12-26", "2 PM"]);
    expect(parseDateCell("12/12/2026", now)).toEqual({ y: 2026, m: 12, d: 12 });
    expect(parseDateCell("Jan 5", now)).toEqual({ y: 2027, m: 1, d: 5 });
    expect(parseDateCell("18th Dec", now)).toEqual({ y: 2026, m: 12, d: 18 });
    expect(parseTimeCell("2:15 PM")).toEqual({ h: 14, min: 15 });
    expect(parseTimeCell("")).toBeNull();
  });
  it("reads a CSV date sheet in India time", () => {
    const rows = readReminders("Subject,Date,Time\nEmbedded Systems,12/12/2026,10:00\nVLSI,Dec 18,", now);
    expect(rows).toHaveLength(2);
    expect(rows[0].payload.due_date).toBe("2026-12-12T04:30:00.000Z");
    expect(rows[1].payload.due_date).toBe("2026-12-18T03:30:00.000Z"); // 9 am when no time is given
  });
  it("reads pasted lines and leaves undated ones unticked", () => {
    const rows = readReminders("DBMS exam 12 dec 10am\nMid-term date sheet\nevery monday 9am DSP lecture", now);
    expect(rows[0].keep).toBe(true);
    expect(rows[1].keep).toBe(false);
    expect(rows[1].warning).toBe("No date found");
    expect(rows[2].payload.schedule_type).toBe("weekly");
  });
});
