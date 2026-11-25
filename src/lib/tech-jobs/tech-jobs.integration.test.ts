import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/** Tech & Startups against an isolated MySQL: crawl reconciliation, the weekly counter, and account erasure/export. No network. */
describe.skipIf(process.env.SOJI_TECH_JOBS_TEST !== "1")("Tech & Startups (MySQL)", () => {
  beforeAll(() => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_tech_jobs_test") throw new Error("Use the isolated soji_tech_jobs_test database");
    vi.stubEnv("APP_DB", "mysql");
  });
  afterAll(async () => {
    await prisma.techJobApply.deleteMany();
    await prisma.techJob.deleteMany();
    vi.unstubAllEnvs();
  });

  const board = (jobs: { id: number; title: string; location?: string }[]) => ({
    jobs: jobs.map((j) => ({ id: j.id, title: j.title, absolute_url: `https://boards.greenhouse.io/acme/jobs/${j.id}`, location: { name: j.location ?? "Remote" },
      content: "&lt;p&gt;We build things.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Fully remote&lt;/li&gt;&lt;/ul&gt;", company_name: "Acme", first_published: "2026-11-20T10:00:00Z" })),
  });

  it("adds remote roles only, keeps the full description, and closes a role after 2 reads without it", async () => {
    const { syncBoard, TECH_SOURCES } = await import("./crawl");
    const gh = TECH_SOURCES.find((s) => s.id === "greenhouse")!;
    const r1 = await syncBoard(gh, "acme", async () => board([{ id: 1, title: "Engineer" }, { id: 2, title: "Designer" }, { id: 3, title: "Office Manager", location: "Berlin" }]));
    expect(r1).toMatchObject({ ok: true, open: 2, added: 2, closed: 0 });
    const eng = await prisma.techJob.findUnique({ where: { externalId: "greenhouse:acme:1" } });
    expect(eng?.description).toBe("We build things.\n\n• Fully remote");
    expect(eng?.board).toBe("greenhouse:acme");

    await syncBoard(gh, "acme", async () => board([{ id: 1, title: "Engineer" }]));
    expect((await prisma.techJob.findUnique({ where: { externalId: "greenhouse:acme:2" } }))).toMatchObject({ missCount: 1, closedAt: null });
    // A failed read changes nothing.
    expect(await syncBoard(gh, "acme", async () => { throw new Error("down"); })).toMatchObject({ ok: false });
    expect((await prisma.techJob.findUnique({ where: { externalId: "greenhouse:acme:2" } }))?.missCount).toBe(1);
    const r3 = await syncBoard(gh, "acme", async () => board([{ id: 1, title: "Engineer" }]));
    expect(r3.closed).toBe(1);
    expect((await prisma.techJob.findUnique({ where: { externalId: "greenhouse:acme:2" } }))?.closedAt).not.toBeNull();
    // Back on the board: open again.
    await syncBoard(gh, "acme", async () => board([{ id: 1, title: "Engineer" }, { id: 2, title: "Designer" }]));
    expect((await prisma.techJob.findUnique({ where: { externalId: "greenhouse:acme:2" } }))).toMatchObject({ missCount: 0, closedAt: null });
  });

  it("counts distinct roles per week, never twice for the same role, and moves anonymous clicks to a new account", async () => {
    const { registerApply, adoptAnonApplies } = await import("./apply");
    const jobs = await prisma.techJob.findMany({ select: { id: true } });
    const now = new Date("2026-11-25T12:00:00Z");
    const anon = { kind: "anon" as const, anonKey: "a".repeat(32) };
    expect((await registerApply(jobs[0].id, anon, { limitOn: true, confirmed: false, now })).used).toBe(0);
    expect((await registerApply(jobs[0].id, anon, { limitOn: true, confirmed: false, now })).repeat).toBe(true);
    expect((await registerApply(jobs[1].id, anon, { limitOn: true, confirmed: false, now })).used).toBe(1);
    expect(await prisma.techJobApply.count({ where: { anonKey: anon.anonKey } })).toBe(2);
    await adoptAnonApplies(anon.anonKey, "acct-tech-1", now);
    const free = { kind: "free" as const, accountId: "acct-tech-1" };
    expect((await registerApply("job-x", free, { limitOn: true, confirmed: false, now })).used).toBe(2);
    // Over the limit with the counter on: the click is not recorded until the person continues; then it is.
    await prisma.techJobApply.createMany({ data: ["j3", "j4"].map((jobId) => ({ jobId, accountId: "acct-tech-1", weekKey: "2026-W48" })) });
    const over = await registerApply("job-y", free, { limitOn: true, confirmed: false, now });
    expect(over.showLimit).toBe(true);
    expect(await prisma.techJobApply.count({ where: { jobId: "job-y" } })).toBe(0);
    expect((await registerApply("job-y", free, { limitOn: true, confirmed: true, now })).showLimit).toBe(false);
    expect(await prisma.techJobApply.count({ where: { jobId: "job-y" } })).toBe(1);
  });
});
