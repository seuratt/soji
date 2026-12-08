import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/**
 * Admin App tabs (2026-12-08): AI requests per person on the App's PostgreSQL backend, and clicks per role on the site MySQL.
 * Run: supabase start; source scripts/local-supabase-env.sh; SOJI_LOCAL_POSTGRES_TEST=1 APP_DB=supabase vitest run <this file>
 */
describe.skipIf(process.env.SOJI_LOCAL_POSTGRES_TEST !== "1")("admin App tabs on PostgreSQL + MySQL", () => {
  const run = randomUUID().slice(0, 8);
  const ids: string[] = [];
  const now = new Date("2026-12-09T12:00:00Z"); // Wednesday: quota week 2026-12-07, month 2026-12
  let db: ReturnType<typeof import("@/lib/app/db").appDb>;

  beforeAll(async () => {
    const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (pg.hostname !== "127.0.0.1" || pg.port !== "55479" || !["127.0.0.1", "localhost"].includes(my.hostname)) {
      throw new Error("Use the local Supabase stack and a local MySQL only");
    }
    vi.stubEnv("APP_DB", "supabase");
    db = (await import("@/lib/app/db")).appDb();
  });

  afterAll(async () => {
    if (!db) return;
    await db.jobPrep.deleteMany({ where: { accountId: { in: ids } } });
    await db.aiCvRequest.deleteMany({ where: { accountId: { in: ids } } });
    await db.aiUsage.deleteMany({ where: { learnerId: { in: ids } } });
    await db.academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.techJobApply.deleteMany({ where: { jobId: { startsWith: `t-${run}` } } });
    await prisma.techJob.deleteMany({ where: { slug: { startsWith: `t-${run}` } } });
    vi.unstubAllEnvs();
  });

  it("counts AI requests per person for the week, the month and in total, with cost", async () => {
    const a = await db.academyLearner.create({ data: { email: `ai-a-${run}@example.test`, name: "Ana" }, select: { id: true } });
    const b = await db.academyLearner.create({ data: { email: `ai-b-${run}@example.test`, name: "Bruno" }, select: { id: true } });
    ids.push(a.id, b.id);
    const thisWeek = new Date("2026-12-07T00:00:00Z");
    const lastMonthWeek = new Date("2026-11-23T00:00:00Z");
    const prep = (accountId: string, weekOf: Date, createdAt: Date, status = "READY") => db.jobPrep.create({ data: {
      accountId, jobRef: "tech:x", jobTitle: "Role", company: "Acme", versionId: "v", status, weekOf, createdAt,
    } });
    await prep(a.id, thisWeek, new Date("2026-12-08T10:00:00Z"));
    await prep(a.id, thisWeek, new Date("2026-12-08T11:00:00Z"), "FAILED");
    await prep(a.id, lastMonthWeek, new Date("2026-11-25T10:00:00Z"));
    await db.aiCvRequest.create({ data: { accountId: a.id, versionId: "v", kind: "REVIEW", status: "READY", weekOf: new Date("2026-11-30T00:00:00Z"), createdAt: new Date("2026-12-02T09:00:00Z") } });
    await db.aiCvRequest.create({ data: { accountId: b.id, versionId: "v", kind: "LANGUAGE", status: "READY", weekOf: lastMonthWeek, createdAt: new Date("2026-11-24T09:00:00Z") } });
    await db.aiUsage.create({ data: { kind: "JOB_PREP", queue: "JOB_PREP", itemId: "i1", learnerId: a.id, model: "m", outcome: "ok", costMicroUsd: 2_000_000, createdAt: new Date("2026-12-08T10:00:00Z") } });
    await db.aiUsage.create({ data: { kind: "JOB_PREP", queue: "JOB_PREP", itemId: "i0", learnerId: a.id, model: "m", outcome: "ok", costMicroUsd: 1_000_000, createdAt: new Date("2026-11-25T10:00:00Z") } });

    const { aiRequestsByAccount } = await import("./ai-requests");
    const r = await aiRequestsByAccount(now);
    expect(r.week).toBe("2026-12-07");
    const ana = r.rows.find((x) => x.accountId === a.id)!;
    const bruno = r.rows.find((x) => x.accountId === b.id)!;
    expect(ana).toMatchObject({ name: "Ana", prep: { week: 2, month: 2, total: 3 }, cv: { week: 0, month: 1, total: 1 }, failed: 1 });
    expect(bruno).toMatchObject({ prep: { week: 0, month: 0, total: 0 }, cv: { week: 0, month: 0, total: 1 }, failed: 0 });
    expect(ana.totalEur).toBeGreaterThan(ana.monthEur);
    expect(ana.monthEur).toBeGreaterThan(0);
    expect(r.rows.indexOf(ana)).toBeLessThan(r.rows.indexOf(bruno));
  });

  it("splits apply clicks between Tech & Startups and roles it cannot find", async () => {
    const job = await prisma.techJob.create({ data: {
      externalId: `greenhouse:t-${run}:1`, source: "greenhouse", board: "acme", slug: `t-${run}-role`, company: "Acme", title: "Engineer",
      url: "https://example.test/1", location: "Remote", countries: [], description: "x", words: 1, tags: [], lastSeenAt: new Date(),
    } });
    const week = (await import("@/lib/tech-jobs/week")).lisbonWeekKey(new Date());
    await prisma.techJobApply.createMany({ data: [
      { jobId: job.id, weekKey: week, anonKey: "a" }, { jobId: job.id, weekKey: week, accountId: ids[0] }, { jobId: job.id, weekKey: "2026-W40", anonKey: "b" },
      { jobId: `t-${run}-gone`, weekKey: week, anonKey: "c" },
    ] });
    const { jobClickStats } = await import("./job-clicks");
    const s = await jobClickStats();
    expect(s.rows.find((r) => r.id === job.id)).toMatchObject({ section: "tech", title: "Engineer", total: 3, week: 2, accounts: 1, closed: false });
    expect(s.rows.find((r) => r.id === `t-${run}-gone`)).toMatchObject({ section: "unknown", total: 1 });
  });
});
