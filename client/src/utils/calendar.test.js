import { describe, expect, it } from "vitest";
import { googleCalendarUrl, rruleOf, toICS } from "./calendar";

const once = { id: "a1", title: "Submit DBMS assignment, final", description: "Check format;\nthen submit", due_date: "2026-12-05T11:30:00.000Z" };
const weekly = { id: "b2", title: "Gym", schedule_type: "weekly", weekdays: [4, 0, 2], due_date: "2026-12-07T00:30:00Z", ends_on: "2027-01-31" };

describe("calendar export", () => {
  it("writes repeat rules", () => {
    expect(rruleOf(weekly)).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20270131T235959Z");
    expect(rruleOf({ schedule_type: "daily", interval_days: 3 })).toBe("RRULE:FREQ=DAILY;INTERVAL=3");
    expect(rruleOf(once)).toBe("");
  });
  it("escapes text and adds an alarm", () => {
    const ics = toICS([once, weekly]);
    expect(ics).toContain("SUMMARY:Submit DBMS assignment\\, final");
    expect(ics).toContain("DESCRIPTION:Check format\\;\\nthen submit");
    expect(ics).toContain("DTSTART:20261205T113000Z");
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
  });
  it("builds a Google Calendar link", () => {
    const url = new URL(googleCalendarUrl(weekly));
    expect(url.searchParams.get("dates")).toBe("20261207T003000Z/20261207T010000Z");
    expect(url.searchParams.get("recur")).toContain("FREQ=WEEKLY");
    expect(googleCalendarUrl({ title: "x" })).toBeNull();
  });
});
