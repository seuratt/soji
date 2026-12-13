import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/** APP-143 · module diagnostics on both backends: three queues with pending, failed and delivered items. */
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const postgres = process.env.APP_DB === "supabase";

describe.skipIf(process.env.SOJI_APP143_TEST !== "1")(`APP-143 module diagnostics (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  let m: { db: typeof import("@/lib/app/db"); diag: typeof import("./module-diagnostics"); file: typeof import("./subscriber-file"); actions: typeof import("@/app/admin/app-actions") };
  const users: Record<string, { id: string; email: string }> = {};
  const db = () => m.db.appDb();

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app143_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app143_test database in MySQL mode");
    }
    m = { db: await import("@/lib/app/db"), diag: await import("./module-diagnostics"), file: await import("./subscriber-file"), actions: await import("@/app/admin/app-actions") };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    for (const [name, caps] of [["support", ["support:operate"]], ["billing", ["billing:read"]], ["pilot", ["support:operate", "pilot:admin"]]] as const) {
      users[name] = await prisma.user.create({ data: { email: `${name}-${run}@example.test`, password: "x", appAdminCapabilities: [...caps] }, select: { id: true, email: true } });
    }
  });

  afterAll(async () => {
    if (!m) return;
    const ids = (await db().academyLearner.findMany({ where: { email: { contains: run } }, select: { id: true } })).map((a) => a.id);
    for (const t of ["weeklyMatch", "aiCvRequest", "interviewSim", "humanReview", "appNotification", "cvVersion"] as const) {
      await (db()[t] as unknown as { deleteMany(a: object): Promise<unknown> }).deleteMany({ where: { accountId: { in: ids } } });
    }
    await db().academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: Object.values(users).map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("flags late, stuck and failed work, hides content and keeps IDs usable for escalation", async () => {
    const a = await db().academyLearner.create({ data: { email: `app143-${run}@example.test`, name: "Diag", src: "app" }, select: { id: true } });
    const now = new Date();
    const monday = (weeksAgo: number) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 7 * weeksAgo));
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      return d;
    };
    const [failed, stuck, delivered] = await Promise.all([
      db().weeklyMatch.create({ data: { accountId: a.id, weekOf: monday(1), status: "FAILED", attempts: 3, error: "runner crashed for person@example.test\nstack" } }),
      db().weeklyMatch.create({ data: { accountId: a.id, weekOf: monday(2), status: "CLAIMED", attempts: 1, leaseUntil: new Date(now.getTime() - 60_000) } }),
      db().weeklyMatch.create({ data: { accountId: a.id, weekOf: monday(3), status: "DELIVERED", deliveredAt: now, emailedAt: now, jobs: [{ ref: "secret-job", title: "Private title" }] } }),
    ]);
    const version = await db().cvVersion.create({ data: { accountId: a.id, label: "Base", source: "BASE", locale: "en", doc: { summary: "Private CV text" } }, select: { id: true } });
    await db().aiCvRequest.create({ data: { accountId: a.id, versionId: version.id, kind: "REVIEW", status: "QUEUED", weekOf: monday(0) } });
    await db().interviewSim.create({ data: { accountId: a.id, jobTitle: "Role", locale: "en", questions: ["q"], answers: ["Private answer"], status: "FAILED", error: "model timeout", submittedAt: now } });

    const d = await m.diag.readModuleDiagnostics(a.id, now);
    const byId = new Map(d.weekly.map((w) => [w.id, w]));
    expect(byId.get(failed.id)).toMatchObject({ status: "FAILED", late: true, error: "runner crashed for [email]", noticeSent: false });
    expect(byId.get(stuck.id)).toMatchObject({ stuck: true, late: true });
    expect(byId.get(delivered.id)).toMatchObject({ late: false, items: 1, noticeSent: true });
    // 2026-12-13 · AI credits: a free account (no Onda B resolved here) has no plan credits.
    expect(d.cvAi).toMatchObject({ quota: 0, pool: true, credits: { plan: "none", period: "free", limit: 0, left: 0 } });
    expect(d.interviews.rows[0]).toMatchObject({ status: "FAILED", error: "model timeout" });
    const json = JSON.stringify(d);
    for (const secret of ["Private CV text", "Private answer", "Private title", "secret-job", "person@example.test"]) expect(json).not.toContain(secret);

    // Support sees it in the account file; billing-only does not; requeue stays with pilot:admin and is audited.
    operator = users.support;
    expect((await m.file.readSubscriberFile(a.id)).diagnostics?.weekly).toHaveLength(3);
    operator = users.billing;
    expect((await m.file.readSubscriberFile(a.id)).diagnostics).toBeUndefined();
    operator = users.support;
    const requeue = new FormData(); requeue.set("id", failed.id); requeue.set("op", "requeue");
    await expect(m.actions.weeklyAction(requeue)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = users.pilot;
    await m.actions.weeklyAction(requeue);
    expect((await db().weeklyMatch.findUniqueOrThrow({ where: { id: failed.id } })).status).toBe("QUEUED");
    const { afterAuditedWrite } = await import("./app-audit");
    await afterAuditedWrite();
    expect(await prisma.adminAccessLog.count({ where: { adminId: users.pilot.id, accountId: failed.id, reason: "REQUEUE" } })).toBe(1);
    operator = null;
  });
});
