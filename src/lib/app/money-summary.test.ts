import { describe, expect, it } from "vitest";
import { buildMoneySummary, moneyFigureSize, workdaysLeft } from "./money-summary";
import type { Entry } from "./finance";

const inc = (date: string, cents: number, status: "PAID" | "PENDING" = "PAID", over: Partial<Entry> = {}): Entry => ({
  kind: "INCOME",
  date,
  platform: "TELUS Digital",
  amountCents: cents,
  currency: "EUR",
  amountBaseCents: cents,
  hours: null,
  status,
  ...over,
});

describe("workdaysLeft (APP-526)", () => {
  it("counts Mon–Fri from today inclusive to the end of the month", () => {
    // 27 Nov 2026 is a Friday: Fri 27, Mon 30 → 2.
    expect(workdaysLeft("2026-11", "2026-11-27")).toBe(2);
    // Saturday 28: only Monday 30.
    expect(workdaysLeft("2026-11", "2026-11-28")).toBe(1);
    expect(workdaysLeft("2026-11", "2026-12-01")).toBe(0);
    // A future month counts every working day (Dec 2026: 23).
    expect(workdaysLeft("2026-12", "2026-11-27")).toBe(23);
  });
});

describe("buildMoneySummary (APP-526)", () => {
  const base = { month: "2026-11", today: "2026-11-27", base: "EUR", goal: null } as const;

  it("one main number: paid income of the month; pending apart", () => {
    const s = buildMoneySummary({ ...base, entries: [inc("2026-11-03", 100000), inc("2026-11-10", 24569, "PENDING"), inc("2026-10-02", 5000)], sessions: [] });
    expect(s.paidCents).toBe(100000);
    expect(s.pendingCents).toBe(24569);
  });

  it("€/h uses the APP-524 rule: sessions when there are any, never adding typed hours", () => {
    const entries = [inc("2026-11-03", 120000, "PAID", { hours: 10 })];
    expect(buildMoneySummary({ ...base, entries, sessions: [{ platform: "TELUS Digital", minutes: 60 * 40 }] })).toMatchObject({ minutes: 2400, perHourCents: 3000 });
    expect(buildMoneySummary({ ...base, entries, sessions: [] })).toMatchObject({ minutes: 600, perHourCents: 12000 });
  });

  it("pending income never counts for €/h; a missing base value makes it unknown", () => {
    expect(buildMoneySummary({ ...base, entries: [inc("2026-11-03", 50000, "PENDING")], sessions: [{ platform: "x", minutes: 120 }] })).toMatchObject({ perHourCents: null, perHourReason: "nothing_paid", minutes: 120 });
    const s = buildMoneySummary({ ...base, entries: [inc("2026-11-03", 50000), inc("2026-11-04", 9000, "PAID", { amountBaseCents: null })], sessions: [{ platform: "x", minutes: 120 }] });
    expect(s).toMatchObject({ perHourCents: null, perHourReason: "missing_fx" });
  });

  it("under 30 minutes → no rate", () => {
    expect(buildMoneySummary({ ...base, entries: [inc("2026-11-03", 5000)], sessions: [{ platform: "x", minutes: 20 }] })).toMatchObject({ perHourCents: null, perHourReason: "too_few_minutes" });
  });

  it("goal: pace per remaining working day; met → done; other currency ignored", () => {
    const entries = [inc("2026-11-03", 159267)];
    const s = buildMoneySummary({ ...base, entries, sessions: [], goal: { targetCents: 200000, currency: "EUR" } });
    expect(s.goal).toMatchObject({ pct: 80, state: "behind", leftCents: 40733, workdaysLeft: 2, perWorkdayCents: 20367 });
    expect(buildMoneySummary({ ...base, entries, sessions: [], goal: { targetCents: 150000, currency: "EUR" } }).goal).toMatchObject({ state: "done", leftCents: 0, perWorkdayCents: null });
    expect(buildMoneySummary({ ...base, entries, sessions: [], goal: { targetCents: 200000, currency: "USD" } }).goal).toBeNull();
  });

  it("chart: only months with paid income plus the current one; fewer than 2 → none", () => {
    const one = buildMoneySummary({ ...base, entries: [inc("2026-11-03", 1000)], sessions: [] });
    expect(one.bars).toEqual([]);
    expect(one.monthsWithData).toBe(1);
    const s = buildMoneySummary({ ...base, entries: [inc("2026-09-03", 1000), inc("2026-10-03", 2000), inc("2026-10-20", 500, "PENDING")], sessions: [] });
    expect(s.bars.map((b) => [b.month, b.paidCents, b.current])).toEqual([
      ["2026-09", 1000, false],
      ["2026-10", 2000, false],
      ["2026-11", 0, true],
    ]);
  });
});

describe("Resumo QA fixes (APP-526)", () => {
  const base = { month: "2026-11", today: "2026-11-27", base: "EUR", goal: null } as const;
  it("counts paid entries without a base value (not in the main number)", () => {
    const s = buildMoneySummary({ ...base, entries: [inc("2026-11-03", 50000), inc("2026-11-04", 30000, "PAID", { amountBaseCents: null }), inc("2026-11-05", 1000, "PENDING", { amountBaseCents: null })], sessions: [] });
    expect(s.paidCents).toBe(50000);
    expect(s.paidMissingFx).toBe(1);
  });
  it("says when the goal is in another currency", () => {
    expect(buildMoneySummary({ ...base, entries: [], sessions: [], goal: { targetCents: 100000, currency: "USD" } }).goalOtherCurrency).toBe("USD");
    expect(buildMoneySummary({ ...base, entries: [], sessions: [], goal: { targetCents: 100000, currency: "EUR" } }).goalOtherCurrency).toBeNull();
  });
  it("main figure scales down by length", () => {
    expect(moneyFigureSize("1 592,67 €")).toBe("l");
    expect(moneyFigureSize("123 456 789,00 €")).toBe("m");
    expect(moneyFigureSize("12 345 678 901,00 €")).toBe("s");
  });
});

