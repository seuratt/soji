import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CITIES } from "@/lib/tech-jobs/cities";
import { cityFtQuery, refreshWorldCities, type CityEntry } from "./geo-hubs-snapshot";
import { quietHours, takeLock } from "../../../scripts/world-city-snapshots";

const T0 = Date.parse("2026-12-06T10:00:00Z");
const all = CITIES.filter((c) => cityFtQuery(c));

describe("worldCities snapshot job (QA B 2026-12-05)", () => {
  it("stops at the time budget and is not complete", async () => {
    let t = T0;
    const r = await refreshWorldCities({}, async () => { t += 10_000; return { n: 1, ids: [] }; }, { budgetMs: 25_000, maxAgeMs: 6 * 3_600_000, now: () => t });
    expect(r.refreshed).toBe(3);
    expect(r.complete).toBe(false);
  });
  it("a failure keeps the old numbers, is marked, retried first and blocks 'complete'", async () => {
    const fresh = new Date(T0 - 60_000).toISOString();
    const prev: Record<string, CityEntry> = Object.fromEntries(all.map((c) => [c.slug, { n: 5, ids: ["x"], at: fresh }]));
    prev[all[7].slug] = { n: 9, ids: ["old"], at: new Date(T0 - 7 * 3_600_000).toISOString() };
    const failing = await refreshWorldCities(prev, async () => { throw new Error("max_statement_time exceeded"); }, { budgetMs: 1e9, maxAgeMs: 6 * 3_600_000, now: () => T0 });
    expect(failing.failed).toBe(1);
    expect(failing.complete).toBe(false);
    expect(failing.cities[all[7].slug]).toMatchObject({ n: 9, ids: ["old"], failed: expect.stringContaining("max_statement_time") });
    const seen: string[] = [];
    const retry = await refreshWorldCities(failing.cities, async (c) => { seen.push(c.slug); return { n: 12, ids: ["new"] }; }, { budgetMs: 1e9, maxAgeMs: 6 * 3_600_000, now: () => T0 });
    expect(seen).toEqual([all[7].slug]);
    expect(retry.complete).toBe(true);
    expect(retry.cities[all[7].slug].failed).toBeUndefined();
  });
  it("one run at a time; a stale lock is taken over; quiet during the nightly load", () => {
    const dir = mkdtempSync(join(tmpdir(), "citylock-"));
    const lock = join(dir, "x.lock");
    expect(takeLock(lock)).toBe(true);
    expect(takeLock(lock)).toBe(false);
    writeFileSync(lock, "1");
    utimesSync(lock, new Date(Date.now() - 2 * 3_600_000), new Date(Date.now() - 2 * 3_600_000));
    expect(takeLock(lock)).toBe(true);
    expect(quietHours(new Date("2026-12-06T22:00:00Z"))).toBe(true);
    expect(quietHours(new Date("2026-12-06T10:00:00Z"))).toBe(false);
  });
});
