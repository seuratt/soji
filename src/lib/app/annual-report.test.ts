import { describe, expect, it } from "vitest";
import { aggregate, type ReportEntry } from "./annual-report";

const e = (date: string, platform: string | null, cents: number, kind: ReportEntry["kind"] = "INCOME", status: ReportEntry["status"] = "PAID", currency = "USD"): ReportEntry => ({ date, kind, status, platform, amountCents: cents, currency, baseCents: cents });

describe("annual report", () => {
  const r = aggregate(
    2026,
    "EUR",
    [e("2026-01-10", "Outlier", 50000), e("2026-01-20", "outlier", 30000), e("2026-03-05", "Mercor", 120000), e("2026-03-06", null, 2000, "EXPENSE"), e("2026-04-01", "Mercor", 9999, "INCOME", "PENDING"), e("2025-12-31", "Mercor", 777)],
    [
      { platform: "Outlier", minutes: 2400 },
      { platform: "Mercor", minutes: 1200 },
    ],
    25,
  );

  it("totals only the year, paid apart from pending, net after expenses", () => {
    expect(r).toMatchObject({ paidCents: 200000, pendingCents: 9999, expensesCents: 2000, netCents: 198000, minutes: 3600, asideCents: 50000 });
  });

  it("groups platforms case-insensitively with the real per-hour", () => {
    expect(r.platforms).toEqual([
      { platform: "Mercor", paidCents: 120000, minutes: 1200, perHourCents: 6000 },
      { platform: "Outlier", paidCents: 80000, minutes: 2400, perHourCents: 2000 },
    ]);
  });

  it("has 12 months", () => {
    expect(r.months).toHaveLength(12);
    expect(r.months[0]).toEqual({ month: "2026-01", paidCents: 80000, expensesCents: 0 });
    expect(r.months[2]).toEqual({ month: "2026-03", paidCents: 120000, expensesCents: 2000 });
  });
});
