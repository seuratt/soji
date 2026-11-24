import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/** APP-145 · incidents on both backends: affected vs control accounts, repeated publish, transport failure, closing. */
let operator: { id: string; email: string } | null = null;
let failFor: string | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/notifications", async (original) => {
  const real = await original<typeof import("@/lib/app/notifications")>();
  return { ...real, notify: vi.fn(async (accountId: string, ...rest: Parameters<typeof real.notify> extends [string, ...infer R] ? R : never) => {
    if (accountId === failFor) throw new Error("transport down");
    return real.notify(accountId, ...rest);
  }) };
});

const postgres = process.env.APP_DB === "supabase";

describe.skipIf(process.env.SOJI_APP145_TEST !== "1")(`APP-145 incidents (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  let m: { db: typeof import("@/lib/app/db"); inc: typeof import("./incidents") };
  const users: Record<string, { id: string; email: string }> = {};
  const db = () => m.db.appDb();
  const person = async (name: string, locale = "pt") => {
    const a = await db().academyLearner.create({ data: { email: `app145-${name}-${run}@example.test`, name, src: "app", locale }, select: { id: true, locale: true } });
    const t = await db().supportTicket.create({ data: { accountId: a.id, requestKey: randomUUID(), category: "TECHNICAL", subject: `Problem ${name}`, status: "WAITING_TEAM" }, select: { id: true } });
    return { ...a, ticket: t.id };
  };
  const bells = (accountId: string) => db().appNotification.count({ where: { accountId, kind: "SYSTEM" } });

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app145_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app145_test database in MySQL mode");
    }
    m = { db: await import("@/lib/app/db"), inc: await import("./incidents") };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    for (const [name, caps] of [["support", ["support:operate"]], ["pilot", ["support:operate", "pilot:admin"]]] as const) {
      users[name] = await prisma.user.create({ data: { email: `${name}-${run}@example.test`, password: "x", appAdminCapabilities: [...caps] }, select: { id: true, email: true } });
    }
  });

  afterAll(async () => {
    if (!m) return;
    const ids = (await db().academyLearner.findMany({ where: { email: { contains: run } }, select: { id: true } })).map((a) => a.id);
    await db().supportIncident.deleteMany({ where: { ownerEmail: { in: [users.support?.email, users.pilot?.email].filter(Boolean) as string[] } } });
    await db().supportIncidentNotice.deleteMany({ where: { accountId: { in: ids } } });
    await db().appNotification.deleteMany({ where: { accountId: { in: ids } } });
    await db().supportTicket.deleteMany({ where: { OR: [{ accountId: { in: ids } }, { subject: { contains: run } }] } });
    await db().academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: Object.values(users).map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("reaches only affected people, once per version, survives a transport failure and keeps history after closing", async () => {
    const [a, b, control] = [await person("a"), await person("b", "en"), await person("control")];
    const external = await db().supportTicket.create({ data: { requestKey: randomUUID(), category: "ACCESS", subject: `External ${run}` }, select: { id: true } });

    operator = users.support;
    const created = await m.inc.createIncident({ title: "Login errors", description: "Internal: auth provider latency" });
    expect(created.status).toBe("created");
    const id = (created as { id: string }).id;
    expect(await m.inc.linkTicket(id, `SA-${a.ticket.slice(-8)}`)).toBe("linked");
    expect(await m.inc.linkTicket(id, b.ticket)).toBe("linked");
    expect(await m.inc.linkTicket(id, external.id)).toBe("linked");
    expect(await m.inc.linkTicket(id, "SA-zzzzzzzz")).toBe("not_found");
    const other = (await m.inc.createIncident({ title: "Other" })) as { id: string };
    expect(await m.inc.linkTicket(other.id, a.ticket)).toBe("other_incident");

    // Publishing to people needs pilot:admin; support can still record status and notes.
    await expect(m.inc.updateIncident(id, { status: "OPEN", publish: true, publicPt: "Estamos a corrigir o login." })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect((await m.inc.updateIncident(id, { status: "MONITORING", note: "Deploy in progress", publish: false })).status).toBe("saved");

    operator = users.pilot;
    failFor = b.id;
    const v1 = await m.inc.updateIncident(id, { status: "MONITORING", publish: true, publicPt: "Estamos a corrigir o login.", publicEn: "We are fixing sign-in." });
    expect(v1).toMatchObject({ status: "saved", notified: 1, failed: 1 });
    failFor = null;
    expect(await m.inc.resendIncident(id)).toMatchObject({ notified: 1, failed: 0 }); // only b, who missed it
    expect(await m.inc.resendIncident(id)).toMatchObject({ notified: 0, failed: 0 }); // same version: nothing new
    expect([await bells(a.id), await bells(b.id), await bells(control.id)]).toEqual([1, 1, 0]);

    expect(await m.inc.incidentBannerFor(a)).toMatchObject({ message: "Estamos a corrigir o login." });
    expect(await m.inc.incidentBannerFor(b)).toMatchObject({ message: "We are fixing sign-in." });
    expect(await m.inc.incidentBannerFor(control)).toBeNull();
    expect(JSON.stringify(await m.inc.incidentBannerFor(a))).not.toContain(b.ticket.slice(-8));

    await m.inc.updateIncident(id, { status: "MONITORING", publish: true, publicPt: "Login corrigido; a vigiar.", publicEn: "Sign-in fixed; monitoring." });
    expect([await bells(a.id), await bells(b.id)]).toEqual([2, 2]);

    expect((await m.inc.updateIncident(id, { status: "RESOLVED", note: "Fixed", publish: false })).status).toBe("saved");
    expect(await m.inc.incidentBannerFor(a)).toBeNull();
    expect((await db().supportTicket.findUniqueOrThrow({ where: { id: a.ticket } })).status).toBe("WAITING_TEAM");
    const file = await m.inc.readIncident(id);
    expect(file?.updates.map((u) => [u.status, u.published])).toEqual([
      ["RESOLVED", false], ["MONITORING", true], ["MONITORING", true], ["MONITORING", false], ["OPEN", false],
    ]);
    expect(file?.tickets).toHaveLength(3);
    expect(await m.inc.linkTicket(id, control.ticket)).toBe("closed");
    operator = null;
  });
});
