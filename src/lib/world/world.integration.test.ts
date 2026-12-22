import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { wdb } from "./db";
import type { Deps } from "@/lib/tech-jobs/workday/sync";
import type { Fetch } from "@/lib/tech-jobs/workday/reader";
import type { WorldInput } from "./store";

/** Worldwide Jobs against two isolated MySQL databases (site + world). No network. */
describe.skipIf(process.env.SOJI_WORLD_TEST !== "1")("Worldwide Jobs (MySQL)", () => {
  beforeAll(() => {
    const main = new URL(process.env.DATABASE_URL ?? "");
    const world = new URL(process.env.WORLD_DATABASE_URL ?? "");
    if (main.hostname !== "127.0.0.1" || main.pathname !== "/soji_world_main_test") throw new Error("Use the isolated soji_world_main_test database");
    if (world.hostname !== "127.0.0.1" || world.pathname !== "/soji_world_test") throw new Error("Use the isolated soji_world_test database");
    vi.stubEnv("APP_DB", "mysql");
  });
  const wipe = async () => {
    await wdb().worldWorkdayPosting.deleteMany();
    await wdb().worldJob.deleteMany();
    await wdb().worldCrawlState.deleteMany();
    await prisma.techJob.deleteMany();
    await prisma.workdayPosting.deleteMany();
  };
  beforeEach(wipe);
  afterAll(async () => { await wipe(); vi.unstubAllEnvs(); });

  const long = (topic: string) => `${topic}. ${"We build useful products with a friendly team in our office every week. ".repeat(20)}`;
  const item = (o: Partial<WorldInput> & { id: string; title: string }): WorldInput => ({
    company: "Acme", location: "Lisbon, Portugal", countries: ["PT"], url: `https://boards.greenhouse.io/acme/jobs/${o.id}`, applyUrl: null, postedAt: "2026-11-20T00:00:00.000Z",
    description: long(o.title), source: "greenhouse", board: "greenhouse:acme", workMode: "onsite", ...o,
  });
  const open = () => wdb().worldJob.findMany({ where: { closedAt: null }, orderBy: { title: "asc" } });

  describe("Stapply rows taken over by our own readers", () => {
    it("keeps the Stapply row and its page address, moves it to our board, and later closes it with our reads", async () => {
      const { storeWorldRole, syncWorldBoard } = await import("./store");
      const st = item({ id: "st:greenhouse:abc", title: "Data Analyst", source: "greenhouse", board: "stapply" });
      expect(await storeWorldRole({ primary: st, title: st.title, countries: st.countries, location: st.location, postedAt: st.postedAt ?? null, variants: null })).toBe("added");
      const before = await wdb().worldJob.findFirstOrThrow({ where: { externalId: "st:greenhouse:abc" } });
      const r = await syncWorldBoard("greenhouse:acme", [item({ id: "greenhouse:acme:1", title: "Data Analyst" })]);
      expect(r.taken).toBe(1);
      expect(r.added).toBe(0);
      const after = await wdb().worldJob.findMany({ where: { closedAt: null } });
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({ id: before.id, slug: before.slug, externalId: "greenhouse:acme:1", board: "greenhouse:acme" });
      // A Stapply reload sees our row as the same role and does not add it back.
      expect(await storeWorldRole({ primary: st, title: st.title, countries: st.countries, location: st.location, postedAt: st.postedAt ?? null, variants: null })).toBe("duplicate");
      await syncWorldBoard("greenhouse:acme", []);
      await syncWorldBoard("greenhouse:acme", []);
      expect(await wdb().worldJob.count({ where: { closedAt: null } })).toBe(0);
    });
  });

  describe("roles seen in a board list without a new full-ad read", () => {
    it("stay open and are not counted as missing", async () => {
      const { syncWorldBoard } = await import("./store");
      await syncWorldBoard("bamboohr:acme", [item({ id: "bamboohr:acme:1", title: "Data Analyst", board: "bamboohr:acme", source: "bamboohr" })]);
      await syncWorldBoard("bamboohr:acme", [], new Date(), ["bamboohr:acme:1"]);
      await syncWorldBoard("bamboohr:acme", [], new Date(), ["bamboohr:acme:1"]);
      expect(await wdb().worldJob.count({ where: { closedAt: null } })).toBe(1);
      await syncWorldBoard("bamboohr:acme", []);
      await syncWorldBoard("bamboohr:acme", []);
      expect(await wdb().worldJob.count({ where: { closedAt: null } })).toBe(0);
    });
  });

  describe("boards read by the Tech & Startups crawl", () => {
    it("stores hybrid and on-site roles once, groups city copies, closes after 2 reads without them", async () => {
      const { syncWorldBoard } = await import("./store");
      const items = [
        item({ id: "greenhouse:acme:1", title: "Data Analyst" }),
        item({ id: "greenhouse:acme:2", title: "Office Manager", workMode: "hybrid", location: "Berlin, Germany", countries: ["DE"] }),
        item({ id: "greenhouse:acme:3", title: "Account Executive - Lisbon", location: "Lisbon, Portugal" }),
        item({ id: "greenhouse:acme:4", title: "Account Executive - Madrid", location: "Madrid, Spain", countries: ["ES"], description: long("Account Executive - Lisbon") }),
      ];
      const r = await syncWorldBoard("greenhouse:acme", items);
      expect(r.added).toBe(3);
      const jobs = await open();
      expect(jobs.map((j) => [j.title, j.workMode])).toEqual([["Account Executive", "onsite"], ["Data Analyst", "onsite"], ["Office Manager", "hybrid"]]);
      const ae = jobs[0];
      expect(Array.isArray(ae.variants) && ae.variants.length).toBe(2);
      expect(ae.country).toBe("PT");
      expect(jobs[1].descZ?.length).toBeGreaterThan(50);

      // Unchanged second read: nothing rewritten.
      expect((await syncWorldBoard("greenhouse:acme", items)).same).toBe(3);
      // Data Analyst gone twice: closes on the second read.
      const without = items.filter((i) => i.id !== "greenhouse:acme:1");
      await syncWorldBoard("greenhouse:acme", without);
      expect((await open()).length).toBe(3);
      await syncWorldBoard("greenhouse:acme", without);
      expect((await open()).map((j) => j.title)).toEqual(["Account Executive", "Office Manager"]);
    });

    it("the same role on another board or source is stored once", async () => {
      const { syncWorldBoard } = await import("./store");
      await syncWorldBoard("greenhouse:acme", [item({ id: "greenhouse:acme:9", title: "Nurse Practitioner", company: "Acme Inc." })]);
      const r = await syncWorldBoard("lever:acme", [item({ id: "lever:acme:x", title: "Nurse Practitioner", company: "ACME", source: "lever", board: "lever:acme" })]);
      expect(r.duplicates).toBe(1);
      expect((await open()).length).toBe(1);
    });
  });

  describe("remote roles", () => {
    it("reads every open short entry across pages, never closed or full ones", async () => {
      const { openMirrored } = await import("./mirror");
      const { syncWorldBoard } = await import("./store");
      await syncWorldBoard("greenhouse:acme", Array.from({ length: 6 }, (_, i) => item({ id: `greenhouse:acme:${i}`, title: `Role number ${i}`, description: long(`Topic ${i} `.repeat(40)) })));
      const rows = await wdb().worldJob.findMany({ orderBy: { externalId: "asc" } });
      expect(rows).toHaveLength(6);
      for (const [i, r] of rows.slice(0, 5).entries()) await wdb().worldJob.update({ where: { id: r.id }, data: { techSlug: `slug-${i}` } });
      await wdb().worldJob.update({ where: { id: rows[4].id }, data: { closedAt: new Date() } });
      for (const page of [1, 2, 4, 100]) expect((await openMirrored(page)).map((r) => r.externalId)).toEqual(rows.slice(0, 4).map((r) => r.externalId));
    });

    it("Tech & Startups roles appear as short entries pointing to their page, and close with them", async () => {
      const { mirrorRemote } = await import("./mirror");
      const now = new Date();
      await prisma.techJob.create({ data: { externalId: "ashby:x:1", source: "ashby", board: "ashby:x", slug: "remote-dev-x-abc", company: "X", title: "Remote Developer", url: "https://jobs.ashbyhq.com/x/1", location: "Remote - Europe", countries: ["DE", "PT"], description: long("Remote dev"), words: 200, tags: [], regions: ",EU,", lastSeenAt: now } });
      expect((await mirrorRemote()).added).toBe(1);
      const [j] = await open();
      expect(j).toMatchObject({ workMode: "remote", techSlug: "remote-dev-x-abc", descZ: null, country: "DE" });
      await prisma.techJob.updateMany({ data: { closedAt: now } });
      expect((await mirrorRemote()).closed).toBe(1);
      expect((await open()).length).toBe(0);
    });
  });

  describe("Workday, every work mode", () => {
    type Role = { path: string; req: string; title: string; location?: string; remoteType?: string; family?: string; posted?: boolean };
    /** A fake Workday; `cap` makes the list report at most that many roles (like the real 2000), so the reader must split by facet. */
    function world(sites: Record<string, Role[]>, opts: { cap?: number; delayMs?: number } = {}) {
      let calls = 0;
      const fetch: Fetch = async (url, init) => {
        calls++;
        if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
        const m = /^https:\/\/([a-z0-9]+)\.wd1\.myworkdayjobs\.com\/wday\/cxs\/[a-z0-9]+\/([A-Za-z]+)(\/.*)$/.exec(url);
        if (!m) return { status: 404, json: null };
        const roles = sites[`${m[1]}/${m[2]}`] ?? [];
        if (init?.method === "POST") {
          const body = init.body as { appliedFacets: Record<string, string[]>; offset: number };
          const fam = body.appliedFacets.jobFamilyGroup?.[0];
          const list = fam ? roles.filter((r) => (r.family ?? "eng") === fam) : roles;
          const families = [...new Set(roles.map((r) => r.family ?? "eng"))];
          return { status: 200, json: {
            total: Math.min(list.length, opts.cap ?? 1e9), jobPostings: list.slice(body.offset, body.offset + 20).map((r) => ({ externalPath: r.path, title: r.title })),
            facets: [{ facetParameter: "jobFamilyGroup", values: families.map((f) => ({ descriptor: f, id: f, count: roles.filter((r) => (r.family ?? "eng") === f).length })) }],
          } };
        }
        const r = Object.values(sites).flat().find((x) => m[3] === x.path);
        if (!r || r.posted === false) return { status: 404, json: null };
        return { status: 200, json: { hiringOrganization: { name: "Acme Inc." }, jobPostingInfo: {
          title: r.title, location: r.location ?? "Lisbon, Portugal", country: { descriptor: "Portugal" }, remoteType: r.remoteType ?? "On Site",
          startDate: "2026-11-20", jobReqId: r.req, posted: true, canApply: true, externalUrl: `https://acme.wd1.myworkdayjobs.com/Careers${r.path}`, jobDescription: `<p>${long(r.title)}</p>`,
        } } };
      };
      const deps: Deps = { fetch, robots: async () => "" };
      return { deps, calls: () => calls };
    }
    const SITES = ["acme|wd1|Careers"];
    const run = async (deps: Deps, budget = 60_000) => {
      const { worldWorkdaySlice } = await import("./workday");
      await wdb().worldCrawlState.updateMany({ data: { lastPassAt: null } });
      return worldWorkdaySlice(budget, deps, SITES);
    };

    it("lists every work mode, splits a capped list by job family, stores on-site and hybrid roles", async () => {
      const roles: Role[] = Array.from({ length: 50 }, (_, i) => ({ path: `/job/l/R${i}`, req: `R${i}`, title: `Engineer ${i}`, family: i < 25 ? "eng" : "ops", remoteType: i % 2 ? "Hybrid" : "On Site" }));
      const w = world({ "acme/Careers": roles }, { cap: 30 });
      const r = await run(w.deps);
      expect(r.listed).toBe(50);
      expect(r.added).toBe(50);
      const jobs = await open();
      expect(jobs.filter((j) => j.workMode === "hybrid").length).toBe(25);
      expect(jobs[0]).toMatchObject({ company: "Acme", country: "PT", source: "workday" });
    });

    it("a remote role Tech & Startups holds is not stored again; a remote role it does not hold is", async () => {
      await prisma.techJob.create({ data: { externalId: "workday:acme:R1", source: "workday", board: "acme/Careers", slug: "remote-r1", company: "Acme", title: "Remote One", url: "https://acme.wd1.myworkdayjobs.com/Careers/job/r/R1", location: "Remote", countries: ["PT"], description: long("x"), words: 200, tags: [], lastSeenAt: new Date() } });
      const w = world({ "acme/Careers": [{ path: "/job/r/R1", req: "R1", title: "Remote One", remoteType: "Remote" }, { path: "/job/r/R2", req: "R2", title: "Remote Two", remoteType: "Remote" }] });
      const r = await run(w.deps);
      expect(r.remote).toBe(1);
      expect((await open()).map((j) => [j.title, j.workMode])).toEqual([["Remote Two", "remote"]]);
    });

    it("reads each employer's newest pending postings, at most 80 per slice, and goes on after a failed one", async () => {
      const { pendingLanes } = await import("./workday");
      const { parseSite } = await import("@/lib/tech-jobs/workday/reader");
      const sites = ["acme|wd1|Careers", "acme|wd1|Interns", "beta|wd1|Jobs"].map(parseSite);
      const row = (site: string, i: number, state = "pending") => ({ key: `${site}${i}${state}`.slice(-40), site, path: `/job/${i}`, title: `T${i}`, state, firstSeenAt: new Date(Date.UTC(2026, 11, 1, 0, i)), lastSeenAt: new Date() });
      await wdb().worldWorkdayPosting.createMany({ data: [
        ...Array.from({ length: 70 }, (_, i) => row(sites[0].key, i)), ...Array.from({ length: 30 }, (_, i) => row(sites[1].key, i)),
        row(sites[2].key, 1), row(sites[2].key, 2, "stored"),
      ] });
      const got: { site: string; path: string }[] = [];
      await pendingLanes(sites, Date.now() + 30_000, async (p) => { got.push(p); if (got.length === 1) throw new Error("one bad posting"); }, () => 0.5);
      expect(got.filter((p) => p.site.startsWith("acme/")).length).toBe(80);
      expect(got.filter((p) => p.site === sites[0].key).slice(0, 2).map((p) => p.path)).toEqual(["/job/69", "/job/68"]);
      expect(got.filter((p) => p.site === sites[2].key).map((p) => p.path)).toEqual(["/job/1"]);
      const none: unknown[] = [];
      await pendingLanes(sites, Date.now() - 1, async (p) => { none.push(p); });
      expect(none).toEqual([]);
    });

    it("a big site's list read stops at the slice end and continues in the next slice", async () => {
      const { scanStep } = await import("./workday");
      const { parseSite } = await import("@/lib/tech-jobs/workday/reader");
      const roles: Role[] = Array.from({ length: 200 }, (_, i) => ({ path: `/job/b/R${i}`, req: `R${i}`, title: `Analyst ${i}` }));
      const w = world({ "acme/Careers": roles }, { delayMs: 15 });
      const s = parseSite(SITES[0]);
      const first = await scanStep(s, w.deps, new Map(), Date.now() + 80);
      expect(first.finished).toBe(false);
      expect(first.listed).toBeGreaterThan(0);
      let step = first;
      for (let i = 0; i < 20 && !step.finished; i++) step = await scanStep(s, w.deps, new Map(), Date.now() + 60_000);
      expect(step.finished).toBe(true);
      expect(await wdb().worldWorkdayPosting.count()).toBe(200);
    });

    it("a role that left is confirmed with one detail read and closes", async () => {
      const roles: Role[] = [{ path: "/job/a/R1", req: "R1", title: "Engineer" }, { path: "/job/a/R2", req: "R2", title: "Designer" }];
      await run(world({ "acme/Careers": roles }).deps);
      expect((await open()).length).toBe(2);
      // R2 leaves the list and its detail answers 404.
      const after = world({ "acme/Careers": [roles[0]], hidden: [{ ...roles[1], posted: false }] });
      const r = await run(after.deps);
      expect(r.missing).toBe(1);
      expect(r.closed).toBe(1);
      expect((await open()).map((j) => j.title)).toEqual(["Engineer"]);
    });

    it("leaves out roles that are not qualified work", async () => {
      await run(world({ "acme/Careers": [{ path: "/job/a/C1", req: "C1", title: "Cashier" }] }).deps);
      expect((await open()).length).toBe(0);
      expect((await wdb().worldWorkdayPosting.findFirst())?.state).toBe("skipped");
    });
  });
});
