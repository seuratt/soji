import { describe, expect, it } from "vitest";
import { byCurrency, hourlyByPlatform, monthly, projection, totals, type Entry } from "./finance";
import { open, seal } from "./secret-box";

const e = (o: Partial<Entry>): Entry => ({ kind: "INCOME", date: "2026-11-05", platform: "Example", amountCents: 10000, currency: "USD", amountBaseCents: 9000, hours: null, status: "PAID", ...o });

describe("finance maths", () => {
  const rows = [
    e({ amountCents: 27500, amountBaseCents: 24750, hours: 12.5, platform: "A" }),
    e({ amountCents: 24000, amountBaseCents: 21600, hours: 8, platform: "B" }),
    e({ amountCents: 41800, amountBaseCents: 41800, currency: "EUR", status: "PENDING", platform: "C" }),
    e({ kind: "EXPENSE", amountCents: 960, amountBaseCents: 960, currency: "EUR", platform: null }),
    e({ date: "2026-10-20", amountBaseCents: 5000 }),
  ];
  it("totals: paid, pending, expenses, net", () => {
    expect(totals(rows.filter((r) => r.date.startsWith("2026-11")))).toEqual({ paid: 46350, pending: 41800, expenses: 960, net: 45390 });
  });
  it("balance per original currency, income only", () => {
    expect(byCurrency(rows)).toEqual([
      { currency: "USD", cents: 61500, platforms: 3 },
      { currency: "EUR", cents: 41800, platforms: 1 },
    ]);
  });
  it("real hourly rate per platform, best first", () => {
    expect(hourlyByPlatform(rows)).toEqual([
      { platform: "B", perHourCents: 2700, reason: null, hours: 8 },
      { platform: "A", perHourCents: 1980, reason: null, hours: 12.5 },
    ]);
  });
  it("monthly series across a year end", () => {
    const s = monthly(rows, "2026-10", "2027-01");
    expect(s.map((x) => x.month)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
    expect(s[0]!.paid).toBe(5000);
    expect(s[2]!.net).toBe(0);
  });
  it("projection scales paid income to the month", () => {
    expect(projection(1000, "2026-11", "2026-11-10")).toBe(3000);
    expect(projection(1000, "2026-10", "2026-11-10")).toBe(1000);
  });
});

describe("secret box", () => {
  const env = { NODE_ENV: "production", APP_DATA_KEY: "a-long-test-secret-key-0123456789" } as unknown as NodeJS.ProcessEnv;
  it("round-trips, uses a random IV, and detects tampering", () => {
    const a = seal("Paid late, chase on Friday", env)!;
    const b = seal("Paid late, chase on Friday", env)!;
    expect(a).not.toBe(b);
    expect(a).not.toContain("Friday");
    expect(open(a, env)).toBe("Paid late, chase on Friday");
    expect(open(a.slice(0, -2) + "xx", env)).toBeNull();
    expect(open(a, { ...env, APP_DATA_KEY: "another-long-secret-key-987654" } as NodeJS.ProcessEnv)).toBeNull();
  });
  it("production without a key stores nothing", () => {
    expect(seal("x", { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe("goalPace (council 2026-11-18)", () => {
  it("on track, behind with the daily amount left, or done", async () => {
    const { goalPace } = await import("./finance");
    expect(goalPace(100000, 150000, "2026-11", "2026-11-20").state).toBe("onTrack");
    expect(goalPace(50000, 200000, "2026-11", "2026-11-20")).toMatchObject({ state: "behind", leftCents: 150000, daysLeft: 11, perDayCents: 13637 });
    expect(goalPace(210000, 200000, "2026-11", "2026-11-20").state).toBe("done");
  });
});
