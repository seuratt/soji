import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import type { Deps } from "./sync";
import type { Fetch } from "./reader";

/** Workday cycle against an isolated MySQL: new roles, roles that left, same requisition on two sites, copies, robots. No network. */
describe.skipIf(process.env.SOJI_TECH_WORKDAY_TEST !== "1")("Workday sync (MySQL)", () => {
  beforeAll(() => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_tech_workday_test") throw new Error("Use the isolated soji_tech_workday_test database");
    vi.stubEnv("APP_DB", "mysql");
  });
  const wipe = async () => {
    await prisma.workdayPosting.deleteMany();
    await prisma.techJob.deleteMany({ where: { source: "workday" } });
    await prisma.techCrawlState.deleteMany({ where: { source: "workday" } });
  };
  beforeEach(wipe);
  afterAll(async () => { await wipe(); vi.unstubAllEnvs(); });

  const long = (topic: string) => `<p>${topic}. ${"We hire people to work from home on meaningful projects with a friendly team. ".repeat(20)}</p>`;
  type Role = { path: string; req: string; title: string; location?: string; desc?: string; posted?: boolean };

  /** A fake Workday where `sites[site]` lists the remote roles; details by path. */
  function world(sites: Record<string, Role[]>, robots: Record<string, string> = {}) {
    const fetch: Fetch = async (url, init) => {
      const m = /^https:\/\/([a-z0-9]+)\.wd1\.myworkdayjobs\.com\/wday\/cxs\/[a-z0-9]+\/([A-Za-z]+)(\/.*)$/.exec(url);
      if (!m) return { status: 404, json: null };
      const roles = sites[`${m[1]}/${m[2]}`] ?? [];
      if (init?.method === "POST") {
        const body = init.body as { appliedFacets: Record<string, string[]>; offset: number };
        if (!Object.keys(body.appliedFacets).length) return { status: 200, json: { total: 0, jobPostings: [], facets: [{ facetParameter: "remoteType", values: [{ descriptor: "Remote", id: "r" }] }] } };
        return { status: 200, json: { total: body.offset === 0 ? roles.length : 0, jobPostings: roles.slice(body.offset, body.offset + 20).map((r) => ({ externalPath: r.path, title: r.title })) } };
      }
      const r = Object.values(sites).flat().find((x) => m[3] === x.path);
      if (!r || r.posted === false) return { status: 404, json: null };
      return { status: 200, json: { hiringOrganization: { name: "Acme Inc." }, jobPostingInfo: {
        title: r.title, location: r.location ?? "Remote, USA", country: { descriptor: "United States of America" }, remoteType: "Remote",
        startDate: "2026-11-20", jobReqId: r.req, posted: true, canApply: true, externalUrl: `https://acme.wd1.myworkdayjobs.com/Careers${r.path}`, jobDescription: r.desc ?? long(r.title),
      } } };
    };
    const deps: Deps = { fetch, robots: async (host) => robots[host] ?? "" };
    return deps;
  }
  const SITES = ["acme|wd1|Careers", "acme|wd1|Global"];
  const run = async (deps: Deps) => {
    const { workdaySlice } = await import("./sync");
    await prisma.techCrawlState.updateMany({ where: { source: "workday" }, data: { lastPassAt: null, cursor: 0 } }); // force a list scan
    return workdaySlice(60_000, deps, SITES);
  };
  const open = () => prisma.techJob.findMany({ where: { source: "workday", closedAt: null }, orderBy: { title: "asc" } });

  it("adds new roles, keeps the full description, and indexes like the other sources", async () => {
    const r = await run(world({ "acme/Careers": [{ path: "/job/a/Engineer_R1", req: "R1", title: "Software Engineer" }, { path: "/job/a/Analyst_R2", req: "R2", title: "Data Analyst" }] }));
    expect(r).toMatchObject({ scanning: true, passDone: true, newPostings: 2, added: 2 });
    const jobs = await open();
    expect(jobs.map((j) => j.title)).toEqual(["Data Analyst", "Software Engineer"]);
    expect(jobs[0]).toMatchObject({ company: "Acme", board: "acme/Careers", regions: ",NA,", area: "data" });
    expect(jobs[0].words).toBeGreaterThan(150);
  });

  it("closes a role in the same cycle once its detail says it left; keeps one that is only hidden from the list once", async () => {
    const roles: Role[] = [{ path: "/job/a/A_R1", req: "R1", title: "Engineer" }, { path: "/job/a/B_R2", req: "R2", title: "Designer" }, { path: "/job/a/C_R3", req: "R3", title: "Writer" }];
    await run(world({ "acme/Careers": roles }));
    // R2 left Workday (404); R3 is off the remote list but still posted ("hidden" holds details only, it is not a listed site).
    const confirmWorld = world({ "acme/Careers": [roles[0]], hidden: [{ ...roles[1], posted: false }, roles[2]] });
    const r = await run(confirmWorld);
    expect(r).toMatchObject({ missing: 2, confirmed: 2, closed: 1 });
    expect((await open()).map((j) => j.title)).toEqual(["Engineer", "Writer"]);
    // Missing from a second complete scan: it closes even though still posted.
    await run(confirmWorld);
    expect((await open()).map((j) => j.title)).toEqual(["Engineer"]);
    // Back on the list: read again and reopened.
    await run(world({ "acme/Careers": roles }));
    expect((await open()).length).toBe(3);
  });

  it("a failed scan changes nothing", async () => {
    await run(world({ "acme/Careers": [{ path: "/job/a/A_R1", req: "R1", title: "Engineer" }] }));
    const broken: Deps = { robots: async () => "", fetch: async () => ({ status: 500, json: null }) };
    const r = await run(broken);
    expect(r.failed).toBe(2);
    expect((await open()).length).toBe(1);
    expect(await prisma.workdayPosting.count({ where: { checkAt: { not: null } } })).toBe(0);
  });

  it("one requisition on two sites is one role; it stays while one site still has it", async () => {
    const role = { path: "/job/a/A_R1", req: "R1", title: "Engineer" };
    await run(world({ "acme/Careers": [role], "acme/Global": [{ ...role, path: "/job/g/A_R1" }] }));
    expect((await open()).length).toBe(1);
    expect(await prisma.workdayPosting.count({ where: { state: "stored", externalId: "workday:acme:R1" } })).toBe(2);
  });

  it("groups copies of one role per state into one role with a link per state", async () => {
    const desc = long("Claims specialist");
    await run(world({ "acme/Careers": ["MO", "PA", "TX"].map((st, i) => ({ path: `/job/${st}/Claims_R${i}`, req: `R${i}`, title: `Claims Specialist - Remote ${st}`, location: `Remote-${st}`, desc: `${desc} Based in ${st}.` })) }));
    const jobs = await open();
    expect(jobs.length).toBe(1);
    expect(jobs[0].title).toBe("Claims Specialist");
    expect(Array.isArray(jobs[0].variants) && jobs[0].variants.length).toBe(3);
    expect(jobs[0].countries).toEqual(["US"]);
  });

  it("drops every role of a site whose robots.txt now disallows it", async () => {
    const roles = { "acme/Careers": [{ path: "/job/a/A_R1", req: "R1", title: "Engineer" }] };
    await run(world(roles));
    await run(world(roles, { "acme.wd1.myworkdayjobs.com": "User-agent: *\nDisallow: /Careers/" }));
    expect((await open()).length).toBe(0);
  });

  it("skips roles that are not remote or not a role", async () => {
    await run(world({ "acme/Careers": [{ path: "/job/a/T_R9", req: "R9", title: "Join our Talent Community" }] }));
    expect((await open()).length).toBe(0);
    expect((await prisma.workdayPosting.findFirst())?.state).toBe("skipped");
  });
});
