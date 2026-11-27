import { describe, expect, it } from "vitest";
import { pulseWeek, summarize } from "./pulse";

describe("platform status pilot", () => {
  it("weeks start on Monday (UTC)", () => {
    expect(pulseWeek(new Date("2026-11-18T23:00:00Z")).toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(pulseWeek(new Date("2026-11-16T00:10:00Z")).toISOString().slice(0, 10)).toBe("2026-11-16");
    // APP-528 QA M3: the account's local week. Sunday 23:30 in New York is already Monday in UTC.
    expect(pulseWeek(new Date("2026-11-23T04:30:00Z"), "America/New_York").toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(pulseWeek(new Date("2026-11-23T04:30:00Z")).toISOString().slice(0, 10)).toBe("2026-11-23");
    expect(pulseWeek(new Date("2026-11-22T23:30:00Z"), "Europe/Lisbon").toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(pulseWeek(new Date("2026-11-22T23:30:00Z"), "Asia/Tokyo").toISOString().slice(0, 10)).toBe("2026-11-23");
    expect(pulseWeek(new Date("2026-11-22T23:30:00Z"), "Not/AZone").toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(pulseWeek(new Date("2026-11-22T12:00:00Z")).toISOString().slice(0, 10)).toBe("2026-11-16");
  });

  it("hides results below 5 answers", () => {
    expect(summarize([{ hadTasks: "YES", paidOnTime: "YES" }])).toEqual({ answers: 1, hidden: true });
  });

  it("gives percentages and leaves 'not paid yet' out of the paid-on-time share", () => {
    const rows = [
      { hadTasks: "YES", paidOnTime: "YES" },
      { hadTasks: "YES", paidOnTime: "YES" },
      { hadTasks: "SOME", paidOnTime: "LATE" },
      { hadTasks: "NO", paidOnTime: "NA" },
      { hadTasks: "YES", paidOnTime: "YES" },
      { hadTasks: "NO", paidOnTime: "YES" },
    ];
    expect(summarize(rows)).toEqual({ answers: 6, tasks: { YES: 50, SOME: 17, NO: 33 }, paidOnTime: 80, paidAnswers: 5 });
  });
});
