import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { wdb } from "@/lib/world/db";
import type { Fetcher } from "./jobs";

/** Partner block: daily allowance and cache against an isolated world database. No network: the partners are stubs. */
describe.skipIf(process.env.SOJI_PARTNERS_TEST !== "1")("partner roles (MySQL)", () => {
  beforeAll(() => {
    const world = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (world.hostname !== "127.0.0.1" || world.pathname !== "/soji_partners_world_test") throw new Error("Use the isolated soji_partners_world_test database");
    vi.stubEnv("APP_DB", "mysql");
    vi.stubEnv("JOOBLE_API_KEY", "test-jooble");
    vi.stubEnv("CAREERJET_API_KEY", "test-careerjet");
  });
  beforeEach(async () => {
    await wdb().worldCrawlState.deleteMany();
    (await import("./jobs")).clearPartnerCache();
  });
  afterAll(async () => { await wdb().worldCrawlState.deleteMany(); vi.unstubAllEnvs(); });

  const who = { ip: "203.0.113.7", userAgent: "Mozilla/5.0 test" };
  const stub = (body: unknown, status = 200) => {
    const calls: { url: string; init: RequestInit }[] = [];
    const f: Fetcher = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify(body), { status }); };
    return { f, calls };
  };
  const jooble = { totalCount: 2, jobs: [
    { title: "Nurse", company: "A", location: "Austin, TX", snippet: "s", link: "https://jooble.org/desc/1", updated: "2026-11-25T00:00:00" },
    { title: "Analyst", company: "B", location: "Denver, CO", snippet: "s", link: "https://jooble.org/desc/2", updated: "2026-11-25T00:00:00" },
  ] };

  it("asks the partner once per search while the answer is fresh", async () => {
    const { partnerJobs } = await import("./jobs");
    const { f, calls } = stub(jooble);
    const now = new Date("2026-11-30T10:00:00Z");
    const a = await partnerJobs({ q: "nurse", loc: "", country: "US", locale: "en" }, who, f, now);
    const b = await partnerJobs({ q: " Nurse ", loc: "", country: "US", locale: "en" }, who, f, new Date(now.getTime() + 3_600_000));
    expect(a.jobs.map((j) => j.title)).toEqual(["Nurse", "Analyst"]);
    expect(b).toEqual(a);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://jooble.org/api/test-jooble");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ keywords: "nurse", location: "" });
  });

  it("stops at the daily allowance and starts again the next day", async () => {
    const { takeBudget } = await import("./jobs");
    const day1 = new Date("2026-11-30T10:00:00Z");
    expect(await takeBudget("jooble", 2, day1)).toBe(true);
    expect(await takeBudget("jooble", 2, day1)).toBe(true);
    expect(await takeBudget("jooble", 2, day1)).toBe(false);
    expect(await takeBudget("careerjet", 2, day1)).toBe(true);
    expect(await takeBudget("jooble", 2, new Date("2026-12-01T00:30:00Z"))).toBe(true);
  });

  it("sends the visitor's IP and browser to Careerjet and shows nothing when the place is unknown or the partner fails", async () => {
    const { partnerJobs } = await import("./jobs");
    const found = stub({ type: "JOBS", hits: 1, jobs: [{ title: "Analista", company: "X", locations: "Lisboa", url: "https://jobviewtrack.com/v2/a", date: "Wed, 25 Nov 2026 10:00:00 GMT" }] });
    const r = await partnerJobs({ q: "analista", loc: "Lisboa", country: "PT", locale: "pt" }, who, found.f);
    expect(r).toMatchObject({ via: "careerjet", jobs: [{ title: "Analista", location: "Lisboa" }] });
    const url = new URL(found.calls[0].url);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ locale_code: "pt_PT", keywords: "analista", location: "Lisboa", user_ip: "203.0.113.7", user_agent: "Mozilla/5.0 test" });
    expect((found.calls[0].init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("test-careerjet:").toString("base64")}`);
    const unknown = stub({ type: "LOCATIONS", locations: [], message: "no matching location found" });
    expect((await partnerJobs({ q: "analista", loc: "Nowhere", country: "PT", locale: "pt" }, who, unknown.f)).jobs).toEqual([]);
    const blocked = stub({ type: "ERROR", error: "Unauthorized access from IP" }, 403);
    expect(await partnerJobs({ q: "x", loc: "", country: "BR", locale: "pt" }, who, blocked.f)).toEqual({ via: "careerjet", jobs: [] });
  });
});
