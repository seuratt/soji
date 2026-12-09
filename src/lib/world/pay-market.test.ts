import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "@/messages/en.json";
import { buildMarkets, pickMarket, type MarketRow } from "./pay-market";

const row = (o: Partial<MarketRow>): MarketRow => ({ area: "engineering", country: "DE", regions: ",EU,", salaryPeriod: "year", salaryCurrency: "EUR", salaryMin: 80000, salaryMax: 90000, ...o });
const many = (n: number, o: Partial<MarketRow>) => Array.from({ length: n }, (_, i) => row({ salaryMin: 70000 + i * 2000, salaryMax: 80000 + i * 2000, ...o }));

const ROWS = [
  ...many(6, {}), // 6 engineering roles in Germany, EUR per year
  ...many(3, { country: "FR" }), // 3 in France: below MIN_N for France, but they count for Europe
  ...many(4, { salaryPeriod: "month", salaryMin: 5000, salaryMax: 6000 }), // another period: never mixed with yearly pay
  ...many(6, { salaryCurrency: "USD" }), // another currency: never mixed with euros
  ...many(8, { area: "other" }), // the leftover bucket is no market
];

vi.mock("next-intl/server", () => ({
  getTranslations: async ({ namespace }: { namespace: string }) => createTranslator({ locale: "en", messages: en, namespace: namespace as "jobExtras" }),
}));
vi.mock("./pay-market", async (orig) => {
  const real = await orig<typeof import("./pay-market")>();
  return { ...real, worldPayMarkets: async () => ({ markets: real.buildMarkets(ROWS), asOf: new Date("2026-11-29T00:00:00Z") }) };
});

describe("pay against the market for Worldwide roles (QA D2 F-3)", () => {
  const markets = buildMarkets(ROWS);
  it("compares only with the same area, period and currency, country first, then region, at least MIN_N roles", () => {
    expect(pickMarket(markets, row({}))).toMatchObject({ place: { kind: "country", code: "DE" }, stat: { n: 6 } });
    // France has 3: the role falls back to Europe (6 DE + 3 FR = 9).
    expect(pickMarket(markets, row({ country: "FR" }))).toMatchObject({ place: { kind: "region", code: "EU" }, stat: { n: 9 } });
    expect(pickMarket(markets, row({ salaryCurrency: "GBP", country: "GB" }))).toBeNull();
    expect(pickMarket(markets, row({ salaryPeriod: "hour" }))).toBeNull();
    expect(pickMarket(markets, row({ area: "other" }))).toBeNull();
    expect(pickMarket(markets, row({ area: "sales" }))).toBeNull();
    expect(pickMarket(markets, row({ salaryMin: null }))).toBeNull();
    // A US range on a Canadian role is another market's pay: no comparison, and it builds no CA market (QA final F-13).
    const ca = buildMarkets([...many(6, { country: "CA", regions: ",NA,", salaryCurrency: "USD" })]);
    expect(ca.size).toBe(0);
    expect(pickMarket(markets, row({ country: "CA", regions: ",NA,", salaryCurrency: "USD" }))).toBeNull();
    // Monthly pay is its own market (4 roles: below MIN_N).
    expect(pickMarket(markets, row({ salaryPeriod: "month", salaryMin: 5500 }))).toBeNull();
  });

  it("writes the block in the role's currency and period, with the market's place and date", async () => {
    const { careersJobExtras } = await import("@/lib/job-extras/extras");
    const base = { title: "Backend Engineer", company: "Acme", countries: ["DE"], salary: null, ats: "Greenhouse", lastSeenAt: new Date("2026-11-28T00:00:00Z"), workMode: "hybrid" };
    const x = await careersJobExtras({ ...base, world: row({ salaryMin: 120000, salaryMax: 150000 }) }, "en");
    expect(x.pay?.pay).toBe("€120,000 – €150,000 / year");
    expect(x.pay?.context).toBe("The median for Engineering roles in Germany on SOJI is €80,000 / year (n=6, November 29, 2026).");
    expect(x.pay?.scale).toEqual({ currency: "EUR", period: "year" });
    const { payBar } = await import("@/lib/job-extras/pay-compare");
    expect(payBar(x.pay!.comparison).scale).toBe(200000);
    expect(payBar({ low: 125000, high: 185000, stat: { ...x.pay!.comparison.stat, median: 175000, p75: 220023 } }).scale).toBe(250000);
    expect((await careersJobExtras({ ...base, world: row({ country: "FR" }) }, "en")).pay?.context).toContain("on SOJI (Europe)");
    // No comparable market, or no world data (Tech & Startups): no block.
    expect((await careersJobExtras({ ...base, world: row({ salaryCurrency: "GBP", country: "GB" }) }, "en")).pay).toBeNull();
    expect((await careersJobExtras(base, "en")).pay).toBeNull();
  });
});
