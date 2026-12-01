import { afterEach, describe, expect, it, vi } from "vitest";

/** 2026-12-01: on the VPS store a page never reads the priced rows; it reads the `snap:payMarkets` snapshot only. */
const findMany = vi.fn();
const findUnique = vi.fn();
vi.mock("./db", () => ({ wdb: () => ({ worldJob: { findMany }, worldCrawlState: { findUnique } }) }));

describe("worldPayMarkets on the VPS store", () => {
  afterEach(() => { delete process.env.WORLD_DB_LIMIT_GB; vi.resetModules(); });

  it("serves the snapshot and never reads the rows", async () => {
    process.env.WORLD_DB_LIMIT_GB = "150";
    const stat = { n: 9, median: 85000, p25: 80000, p75: 90000, high: 95000 };
    findUnique.mockResolvedValue({ data: JSON.stringify({ asOf: "2026-12-01T06:00:00.000Z", entries: [["engineering|year|EUR|C:DE", stat]] }) });
    const { worldPayMarkets, warmWorldPayMarkets } = await import("./pay-market");
    const r = await worldPayMarkets();
    expect(r.markets.get("engineering|year|EUR|C:DE")?.n).toBe(9);
    expect(r.asOf.toISOString()).toBe("2026-12-01T06:00:00.000Z");
    expect(await warmWorldPayMarkets()).toBe(false);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("gives empty markets when the snapshot is missing", async () => {
    process.env.WORLD_DB_LIMIT_GB = "150";
    findUnique.mockResolvedValue(null);
    const { worldPayMarkets } = await import("./pay-market");
    expect((await worldPayMarkets()).markets.size).toBe(0);
    expect(findMany).not.toHaveBeenCalled();
  });
});
