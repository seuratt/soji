import { describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import en from "@/messages/en.json";
import { buildMarkets, type MarketRow } from "@/lib/world/pay-market";

vi.mock("next-intl/server", () => ({
  getTranslations: async ({ namespace }: { namespace: string }) => createTranslator({ locale: "en", messages: en, namespace: namespace as "jobExtras" }),
}));

const row = (min: number, max: number, period = "year"): MarketRow => ({ area: "data", country: "DE", regions: ",EU,", salaryPeriod: period, salaryCurrency: "EUR", salaryMin: min, salaryMax: max });
// Midpoints 60,000.25 · 70,000.5 · 80,000.75 · 90,001 · 100,001.25: the median (80,000.75) has cents.
const yearly = [row(50000, 70000.5), row(60000, 80001), row(70000, 90001.5), row(80000, 100002), row(90000, 110002.5)];
const hourly = [row(30, 40.15, "hour"), row(35, 45.15, "hour"), row(40, 50.15, "hour"), row(45, 55.15, "hour"), row(50, 60.15, "hour")];

vi.mock("@/lib/world/pay-market", async (orig) => {
  const real = await orig<typeof import("@/lib/world/pay-market")>();
  return { ...real, worldPayMarkets: async () => ({ markets: real.buildMarkets([...yearly, ...hourly]), asOf: new Date("2026-11-29T00:00:00Z") }) };
});

/** Review 2026-11-29: a median of midpoints showed "€103,963.75 / year"; yearly and monthly medians read as whole units. */
describe("Worldwide pay median rounding", () => {
  const job = { title: "Data Engineer", company: "Acme", countries: ["DE"], salary: null, ats: "Ashby", lastSeenAt: new Date("2026-11-28T00:00:00Z"), workMode: "onsite" };
  it("drops cents from a yearly median and keeps them on an hourly one", async () => {
    expect(buildMarkets(yearly).size).toBeGreaterThan(0);
    const { careersJobExtras } = await import("./extras");
    const y = await careersJobExtras({ ...job, world: row(85000, 95000) }, "en");
    expect(y.pay?.context).toMatch(/€80,001 \/ year/);
    expect(y.pay?.context).not.toMatch(/\.\d\d \/ year/);
    const h = await careersJobExtras({ ...job, world: row(42, 48, "hour") }, "en");
    expect(h.pay?.context).toMatch(/€45\.08 \/ hour/);
  });
});
