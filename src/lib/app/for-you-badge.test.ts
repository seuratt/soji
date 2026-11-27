import { beforeEach, describe, expect, it, vi } from "vitest";
import { cachedFreshForYouCount, clearForYouBadgeCache, freshForYouCount } from "./for-you-badge";

const now = new Date("2026-11-27T12:00:00Z");
const job = (slug: string, hoursAgo: number, over: Partial<{ matched: boolean; score: number; elig: { status: string } }> = {}) => ({
  slug,
  matched: true,
  score: 80,
  elig: { status: "ok" },
  createdAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
  ...over,
});

describe("freshForYouCount", () => {
  it("counts picks for you published less than 72 h ago, never ruled-out or unmatched ones", () => {
    const jobs = [job("a", 2), job("b", 71), job("c", 73), job("d", 1, { elig: { status: "no" } }), job("e", 1, { matched: false })];
    expect(freshForYouCount(jobs, now)).toBe(2);
  });
  it("only looks inside the top picks (pickForYou keeps 10)", () => {
    const old = Array.from({ length: 10 }, (_, i) => job(`old${i}`, 200, { score: 90 }));
    expect(freshForYouCount([...old, job("new", 1, { score: 50 })], now)).toBe(0);
  });
});

describe("cachedFreshForYouCount", () => {
  beforeEach(() => clearForYouBadgeCache());
  it("loads once per key for 5 minutes", async () => {
    const load = vi.fn(async () => 3);
    expect(await cachedFreshForYouCount("acc:pt", load, 0)).toBe(3);
    expect(await cachedFreshForYouCount("acc:pt", load, 4 * 60_000)).toBe(3);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it("after 5 minutes returns the stale value at once and refreshes in the background (QA M3)", async () => {
    let value = 3;
    const load = vi.fn(async () => value);
    await cachedFreshForYouCount("acc:es", load, 0);
    value = 5;
    expect(await cachedFreshForYouCount("acc:es", load, 6 * 60_000)).toBe(3);
    await new Promise((r) => setTimeout(r, 0));
    expect(load).toHaveBeenCalledTimes(2);
    expect(await cachedFreshForYouCount("acc:es", load, 7 * 60_000)).toBe(5);
  });
});
