import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { wdb } from "./db";
import { wkItem } from "./workable.fixture";
import type { WkDeps, WkJob, WkPage } from "./workable";

/** Workable lanes against an isolated world database. No network: the search API is a stub. */
describe.skipIf(process.env.SOJI_WORKABLE_WORLD_TEST !== "1")("Workable source (MySQL)", () => {
  beforeAll(() => {
    const world = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (world.hostname !== "127.0.0.1" || world.pathname !== "/soji_workable_world_test") throw new Error("Use the isolated soji_workable_world_test database");
    vi.stubEnv("APP_DB", "mysql");
    vi.stubEnv("WORKABLE_WORLD", "on");
  });
  const wipe = async () => { await wdb().worldJob.deleteMany(); await wdb().worldCrawlState.deleteMany(); };
  beforeEach(wipe);
  afterAll(async () => { await wipe(); vi.unstubAllEnvs(); });

  /** A stub API listing `items` in pages of `size` (token "p<n>"); `answer` overrides the answer to a page. */
  const api = (items: WkJob[], o: { size?: number; fresh?: WkJob[]; answer?: (page: number) => WkPage | null } = {}): WkDeps & { calls: Record<string, string>[] } => {
    const calls: Record<string, string>[] = [];
    const size = o.size ?? 2;
    return {
      calls,
      async list(params) {
        calls.push(params);
        const list = params.day_range ? (o.fresh ?? []) : items;
        const page = params.pageToken ? Number(params.pageToken.slice(1)) : 1;
        const forced = o.answer?.(page);
        if (forced) return forced;
        const jobs = list.slice((page - 1) * size, page * size);
        return { ok: true, total: list.length, jobs, next: page * size < list.length ? `p${page + 1}` : null };
      },
    };
  };
  const open = () => wdb().worldJob.findMany({ where: { closedAt: null }, orderBy: { title: "asc" } });
  const later = (d: Date, ms: number) => new Date(d.getTime() + ms);

  it("stores one role for per-country copies, with a link per place, and keeps the pace", async () => {
    const { workableSlice, SLICE_GAP_MS } = await import("./workable");
    const items = [
      wkItem({ id: "1", country: "Portugal" }), wkItem({ id: "2", title: "VP of Marketing", country: "Estonia" }),
      wkItem({ id: "3", country: "Estonia" }), wkItem({ id: "4", country: "United Kingdom" }), wkItem({ id: "5", title: "Warehouse Associate" }),
    ];
    const now = new Date("2026-11-30T12:00:00Z");
    const r = await workableSlice(10_000, api(items), now);
    expect(r).toMatchObject({ lane: "pass", ran: true, pages: 3, listed: 5, added: 2, copies: 2, skipped: 1, closed: 0, laneDone: true });
    const jobs = await open();
    expect(jobs.map((j) => [j.title, j.location, j.countries, j.workMode])).toEqual([
      ["Account Executive", "Estonia, Portugal, United Kingdom", ["EE", "PT", "GB"], "remote"],
      ["VP of Marketing", "Estonia", ["EE"], "remote"],
    ]);
    expect((jobs[0].variants as { url: string }[]).map((v) => v.url)).toEqual([
      "https://jobs.workable.com/view/code3/account-executive", "https://jobs.workable.com/view/code1/account-executive", "https://jobs.workable.com/view/code4/account-executive",
    ]);
    // Called again before the gap: no request at all.
    const stub = api(items);
    expect(await workableSlice(10_000, stub, later(now, SLICE_GAP_MS - 1000))).toMatchObject({ ran: false, reason: "paused" });
    expect(stub.calls).toHaveLength(0);
  });

  it("reads at most PAGES_PER_SLICE pages per call and resumes from the saved token", async () => {
    const { workableSlice, PAGES_PER_SLICE, SLICE_GAP_MS } = await import("./workable");
    const items = Array.from({ length: PAGES_PER_SLICE + 3 }, (_, i) => wkItem({ id: String(i), title: `Analyst ${i}` }));
    const now = new Date("2026-11-30T12:00:00Z");
    const first = await workableSlice(60_000, api(items, { size: 1 }), now);
    expect(first).toMatchObject({ pages: PAGES_PER_SLICE, added: PAGES_PER_SLICE, laneDone: false });
    const second = api(items, { size: 1 });
    const next = await workableSlice(60_000, second, later(now, SLICE_GAP_MS));
    expect(second.calls[0].pageToken).toBe(`p${PAGES_PER_SLICE + 1}`);
    expect(next).toMatchObject({ pages: 3, added: 3, laneDone: true });
  });

  it("pauses on a 429 until its Retry-After and sends nothing meanwhile", async () => {
    const { workableSlice } = await import("./workable");
    const now = new Date("2026-11-30T12:00:00Z");
    const blocked = api([wkItem({ id: "1" }), wkItem({ id: "2", title: "Designer" }), wkItem({ id: "3", title: "Engineer" })], {
      answer: (page) => (page === 2 ? { ok: false, reason: "http 429", status: 429, retryAfterMs: 86_375_000 } : null),
    });
    const r = await workableSlice(10_000, blocked, now);
    expect(r).toMatchObject({ pages: 1, reason: "rate limited", laneDone: false });
    const st = await wdb().worldCrawlState.findUnique({ where: { source: "workable" } });
    expect(st?.token).toBe("p2");
    expect(st!.pausedUntil!.getTime()).toBeGreaterThan(now.getTime() + 86_375_000);
    const quiet = api([]);
    expect(await workableSlice(10_000, quiet, later(now, 12 * 3_600_000))).toMatchObject({ ran: false, reason: "paused" });
    expect(quiet.calls).toHaveLength(0);
  });

  it("closes roles and places that left only after a complete pass, and runs the fresh lane after it", async () => {
    const { workableSlice, PASS_GAP_MS, SLICE_GAP_MS } = await import("./workable");
    const day1 = new Date("2026-11-30T06:00:00Z");
    await workableSlice(60_000, api([wkItem({ id: "1", country: "Portugal" }), wkItem({ id: "2", country: "Estonia" }), wkItem({ id: "3", title: "Engineer" })]), day1);
    expect(await open()).toHaveLength(2);
    // The fresh lane runs next (a pass has run once): a new role from the last day.
    const t2 = later(day1, SLICE_GAP_MS);
    const freshApi = api([], { fresh: [wkItem({ id: "9", title: "Data Analyst", workplace: "on_site", city: "Lisbon" })] });
    expect(await workableSlice(60_000, freshApi, t2)).toMatchObject({ lane: "fresh", added: 1, laneDone: true });
    expect(freshApi.calls[0].day_range).toBe("1");
    // Next pass: Engineer left, the role left Estonia; a failed page first keeps everything open.
    const t3 = later(t2, PASS_GAP_MS + SLICE_GAP_MS);
    const next = [wkItem({ id: "1", country: "Portugal" }), wkItem({ id: "9", title: "Data Analyst", workplace: "on_site", city: "Lisbon" }), wkItem({ id: "10", title: "Lawyer" })];
    expect(await workableSlice(60_000, api(next, { answer: (p) => (p === 2 ? { ok: false, reason: "http 503", status: 503 } : null) }), t3)).toMatchObject({ pages: 1, closed: 0, laneDone: false });
    expect(await open()).toHaveLength(3);
    const t4 = later(t3, SLICE_GAP_MS);
    const done = await workableSlice(60_000, api(next), t4);
    expect(done).toMatchObject({ lane: "pass", closed: 1, laneDone: true });
    const jobs = await open();
    expect(jobs.map((j) => [j.title, j.location])).toEqual([["Account Executive", "Portugal"], ["Data Analyst", "Lisbon, Portugal"], ["Lawyer", "Portugal"]]);
    expect(jobs[0].variants).toBeNull();
  });

  it("drops a page token the API no longer accepts, without closing anything", async () => {
    const { workableSlice, SLICE_GAP_MS } = await import("./workable");
    const now = new Date("2026-11-30T12:00:00Z");
    const items = [wkItem({ id: "1" }), wkItem({ id: "2", title: "Designer" }), wkItem({ id: "3", title: "Engineer" })];
    await workableSlice(10_000, api(items, { size: 1, answer: (p) => (p === 2 ? { ok: false, reason: "http 503", status: 503 } : null) }), now);
    const r = await workableSlice(10_000, api(items, { size: 1, answer: (p) => (p === 2 ? { ok: false, reason: "http 400", status: 400 } : null) }), later(now, SLICE_GAP_MS));
    expect(r).toMatchObject({ reason: "token refused", closed: 0 });
    const st = await wdb().worldCrawlState.findUnique({ where: { source: "workable" } });
    expect(st?.token).toBeNull();
    expect(await open()).toHaveLength(1);
  });
});
