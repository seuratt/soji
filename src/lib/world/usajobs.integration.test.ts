import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { wdb } from "./db";
import { usaItem } from "./usajobs.fixture";
import type { UsaDeps, UsaJob } from "./usajobs";

/** USAJOBS pass against an isolated world database. No network: the search API is a stub. */
describe.skipIf(process.env.SOJI_USA_WORLD_TEST !== "1")("USAJOBS source (MySQL)", () => {
  beforeAll(() => {
    const world = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (world.hostname !== "127.0.0.1" || world.pathname !== "/soji_usa_world_test") throw new Error("Use the isolated soji_usa_world_test database");
    vi.stubEnv("APP_DB", "mysql");
  });
  const wipe = async () => { await wdb().worldJob.deleteMany(); await wdb().worldCrawlState.deleteMany(); };
  beforeEach(wipe);
  afterAll(async () => { await wipe(); vi.unstubAllEnvs(); });

  /** A stub API that lists `items` in pages of `size`; `fail` makes one page answer with an error. */
  const api = (items: UsaJob[], o: { size?: number; total?: number; fail?: number } = {}): UsaDeps & { calls: Record<string, string>[] } => {
    const calls: Record<string, string>[] = [];
    const size = o.size ?? 2;
    return {
      calls,
      pageSize: size,
      async search(params) {
        calls.push(params);
        if (params.ResultsPerPage === "1") return { ok: true, total: o.total ?? items.length, items: items.slice(0, 1) };
        const page = Number(params.Page);
        if (page === o.fail) return { ok: false, reason: "http 503" };
        return { ok: true, total: items.length, items: items.slice((page - 1) * size, page * size) };
      },
    };
  };
  const open = () => wdb().worldJob.findMany({ where: { closedAt: null }, orderBy: { externalId: "asc" } });

  it("stores a pass page by page, skips closed and unqualified roles, then waits for the next pass", async () => {
    const { usajobsSlice } = await import("./usajobs");
    const items = [usaItem({ id: "1" }), usaItem({ id: "2", title: "Program Analyst", telework: false }), usaItem({ id: "3", title: "Custodian" }), usaItem({ id: "4", title: "Nurse", close: "2026-01-01T00:00:00" })];
    const now = new Date("2026-11-30T12:00:00Z");
    const r = await usajobsSlice(10_000, api(items), now);
    expect(r).toMatchObject({ ran: true, pages: 2, listed: 4, added: 2, skipped: 2, closed: 0, passDone: true });
    const jobs = await open();
    expect(jobs.map((j) => [j.externalId, j.workMode, j.country, j.salaryMin, j.salaryPeriod])).toEqual([
      ["usajobs:1", "hybrid", "US", 93994, "year"],
      ["usajobs:2", "onsite", "US", 93994, "year"],
    ]);
    const again = await usajobsSlice(10_000, api(items), new Date(now.getTime() + 3_600_000));
    expect(again).toMatchObject({ ran: false, reason: "between passes" });
  });

  it("resumes on the failed page and closes roles that left only after a complete pass", async () => {
    const { usajobsSlice, PASS_EVERY_MS } = await import("./usajobs");
    const day1 = new Date("2026-11-30T06:00:00Z");
    await usajobsSlice(10_000, api([usaItem({ id: "1", title: "Economist" }), usaItem({ id: "2", title: "Attorney" }), usaItem({ id: "3", title: "Engineer" })]), day1);
    expect(await open()).toHaveLength(3);
    // Next pass: role 2 left USAJOBS, and page 2 fails first.
    const day2 = new Date(day1.getTime() + PASS_EVERY_MS + 60_000);
    const next = [usaItem({ id: "1", title: "Economist" }), usaItem({ id: "3", title: "Engineer" }), usaItem({ id: "5", title: "Statistician" })];
    const broken = await usajobsSlice(10_000, api(next, { fail: 2 }), day2);
    expect(broken).toMatchObject({ pages: 1, closed: 0, passDone: false, reason: "http 503" });
    expect(await open()).toHaveLength(3);
    const fixed = await usajobsSlice(10_000, api(next), new Date(day2.getTime() + 300_000));
    expect(fixed).toMatchObject({ pages: 1, added: 1, closed: 1, passDone: true });
    expect((await open()).map((j) => j.externalId)).toEqual(["usajobs:1", "usajobs:3", "usajobs:5"]);
  });

  it("does not close anything when the API suddenly lists far fewer roles", async () => {
    const { usajobsSlice, PASS_EVERY_MS } = await import("./usajobs");
    const day1 = new Date("2026-11-30T06:00:00Z");
    await usajobsSlice(10_000, api(["Economist", "Attorney", "Engineer", "Chemist"].map((t, i) => usaItem({ id: String(i + 1), title: t }))), day1);
    const r = await usajobsSlice(10_000, api([usaItem({ id: "1", title: "Economist" })]), new Date(day1.getTime() + PASS_EVERY_MS + 60_000));
    expect(r).toMatchObject({ passDone: true, closed: 0 });
    expect(await open()).toHaveLength(4);
  });

  it("splits the search by department when one search would pass the API's 10,000-row cap", async () => {
    const { usajobsSlice, DEPARTMENTS } = await import("./usajobs");
    const deps = api([usaItem({ id: "1" })], { total: 12_000 });
    await usajobsSlice(10_000, deps, new Date("2026-11-30T06:00:00Z"));
    expect(deps.calls.filter((c) => c.Organization).map((c) => c.Organization)).toEqual(DEPARTMENTS);
  });
});
