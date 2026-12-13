import { describe, expect, it } from "vitest";
import { appliedThisWeek, FREE_APPLIED_WEEK } from "./applied-week";

describe("appliedThisWeek", () => {
  const now = new Date("2026-12-16T10:00:00Z"); // Wednesday; week starts Monday 2026-12-14 (Lisbon)
  it("counts only dates in the current Lisbon week", () => {
    const r = appliedThisWeek([new Date("2026-12-14T09:00:00Z"), new Date("2026-12-13T22:00:00Z"), null, new Date("2026-12-16T08:00:00Z")], now);
    expect(r).toEqual({ used: 2, limit: FREE_APPLIED_WEEK, left: FREE_APPLIED_WEEK - 2 });
  });
  it("never goes below zero", () => {
    const dates = Array.from({ length: 12 }, () => new Date("2026-12-15T10:00:00Z"));
    expect(appliedThisWeek(dates, now).left).toBe(0);
  });
  it("is 10 a week on the free plan", () => {
    expect(FREE_APPLIED_WEEK).toBe(10);
  });
});
