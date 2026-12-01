import { afterEach, describe, expect, it, vi } from "vitest";

/** QA final F-15: one read at a time, and a stale result is served while the rebuild runs in the background. */
const findMany = vi.fn();
vi.mock("./db", () => ({ wdb: () => ({ worldJob: { findMany } }) }));

const rows = (n: number) => Array.from({ length: n }, () => ({ area: "engineering", country: "DE", regions: ",EU,", salaryPeriod: "year", salaryCurrency: "EUR", salaryMin: 80000, salaryMax: 90000 }));

describe("worldPayMarkets cache", () => {
  afterEach(() => vi.useRealTimers());

  it("single-flights concurrent builds and serves the stale value while refreshing", async () => {
    vi.useFakeTimers();
    let release: (v: unknown) => void = () => {};
    findMany.mockImplementationOnce(() => new Promise((r) => (release = r)));
    const { worldPayMarkets } = await import("./pay-market");
    const a = worldPayMarkets();
    const b = worldPayMarkets();
    release(rows(5));
    const [ra, rb] = await Promise.all([a, b]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(ra.markets).toBe(rb.markets);
    expect(ra.markets.size).toBe(2); // country DE + region EU

    // 11 minutes later: the old result comes back at once, and one background rebuild starts.
    vi.advanceTimersByTime(11 * 60_000);
    let release2: (v: unknown) => void = () => {};
    findMany.mockImplementationOnce(() => new Promise((r) => (release2 = r)));
    const stale = await worldPayMarkets();
    expect(stale.markets).toBe(ra.markets);
    await worldPayMarkets();
    expect(findMany).toHaveBeenCalledTimes(2);
    release2(rows(6));
    await vi.waitFor(async () => expect((await worldPayMarkets()).markets.get("engineering|year|EUR|C:DE")?.n).toBe(6));
  });
});
