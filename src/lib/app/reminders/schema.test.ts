import { describe, expect, it } from "vitest";
import { reminderSchema } from "./schema";

const base = { title: "Teste", notes: null, categoryId: null, startDate: "2026-11-12", time: null, unit: "NONE", interval: 1, byMonths: null, monthDay: null, endDate: null, count: null, leadDays: 0, email: true, templateKey: null, sourceUrl: null } as const;

describe("reminderSchema", () => {
  it("accepts a plain one-off reminder", () => {
    const r = reminderSchema.safeParse(base);
    expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  });
  it("accepts a template with months and an official https source", () => {
    expect(reminderSchema.safeParse({ ...base, unit: "MONTH", byMonths: [1, 4, 7, 10], monthDay: -1, leadDays: 7, sourceUrl: "https://www.seg-social.pt/x" }).success).toBe(true);
  });
  it("rejects bad dates, times, day 0, end before start and http sources", () => {
    expect(reminderSchema.safeParse({ ...base, startDate: "2026-02-30" }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...base, time: "25:00" }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...base, unit: "MONTH", monthDay: 0 }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...base, unit: "DAY", endDate: "2026-01-01" }).success).toBe(false);
    expect(reminderSchema.safeParse({ ...base, sourceUrl: "http://x.com" }).success).toBe(false);
  });
});
