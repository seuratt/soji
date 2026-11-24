import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/** APP-142 · App segments for Newsletter campaigns on both backends. Nothing is sent. */
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

const postgres = process.env.APP_DB === "supabase";

describe.skipIf(process.env.SOJI_APP142_TEST !== "1")(`APP-142 App segments (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  const email = (n: string) => `app142-${n}-${run}@example.test`;
  let m: { db: typeof import("@/lib/app/db"); seg: typeof import("./app-segments"); camp: typeof import("./newsletter-campaigns"); actions: typeof import("@/app/admin/segment-actions"); save: typeof import("@/app/admin/campaign-actions"); data: typeof import("@/lib/app/account-data") };
  const users: Record<string, { id: string; email: string }> = {};
  const db = () => m.db.appDb();
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app142_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app142_test database in MySQL mode");
    }
    m = {
      db: await import("@/lib/app/db"), seg: await import("./app-segments"), camp: await import("./newsletter-campaigns"),
      actions: await import("@/app/admin/segment-actions"), save: await import("@/app/admin/campaign-actions"), data: await import("@/lib/app/account-data"),
    };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    for (const [name, caps] of [["manager", ["accounts:manage"]], ["support", ["support:operate"]]] as const) {
      users[name] = await prisma.user.create({ data: { email: email(name), password: "x", appAdminCapabilities: [...caps] }, select: { id: true, email: true } });
    }
    const now = new Date();
    const people: [string, { src: string; verified: boolean }, { consent: boolean; unsubscribed?: boolean } | null][] = [
      ["consent", { src: "app", verified: true }, { consent: true }],
      ["topic", { src: "app", verified: true }, { consent: false }],
      ["left", { src: "app", verified: true }, { consent: true, unsubscribed: true }],
      ["nosub", { src: "app", verified: true }, null],
      ["academy", { src: "academy", verified: true }, { consent: true }],
      ["unverified", { src: "app", verified: false }, { consent: true }],
    ];
    for (const [name, acc, sub] of people) {
      ids[name] = (await db().academyLearner.create({ data: { email: email(name), name, src: acc.src, emailVerifiedAt: acc.verified ? now : null, locale: name === "topic" ? "es" : "pt" }, select: { id: true } })).id;
      if (sub) await prisma.newsletterSubscriber.create({ data: { email: email(name), locale: name === "topic" ? "es" : "pt", token: randomUUID(), marketingConsentAt: sub.consent ? now : null, unsubscribedAt: sub.unsubscribed ? now : null } });
    }
  });

  afterAll(async () => {
    if (!m) return;
    await prisma.newsletter.deleteMany({ where: { subject: { contains: run } } });
    await prisma.newsletterSubscriber.deleteMany({ where: { email: { contains: run } } });
    await db().academyLearner.deleteMany({ where: { id: { in: Object.values(ids) } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: Object.values(users).map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("counts the segment auditably, needs consent and an active subscription, and re-evaluates at send time", async () => {
    const segment = { filters: { scope: "app" as const, q: run, verification: "confirmed" as const, state: undefined, origin: undefined }, label: `Seg ${run}`, version: 1, createdAt: "", createdBy: "" };
    expect(await m.seg.appSegmentReport(segment, true)).toMatchObject({ accounts: 4, eligible: 1, notSubscribed: 1, unsubscribed: 1, noConsent: 1, byLocale: { pt: 1 } });
    const audience = { appSegment: segment };
    const promo = (await m.camp.audienceSubscribers({ audience, promotional: true } as never)).map((s) => s.email);
    expect(promo).toEqual([email("consent")]);
    const topic = (await m.camp.audienceSubscribers({ audience, promotional: false } as never)).map((s) => s.email).sort();
    expect(topic).toEqual([email("consent"), email("topic")].sort());

    // Consent withdrawn after the campaign was created, then the account erased: both drop out at the next run.
    await prisma.newsletterSubscriber.update({ where: { email: email("topic") }, data: { unsubscribedAt: new Date() } });
    expect((await m.camp.audienceSubscribers({ audience, promotional: false } as never)).map((s) => s.email)).toEqual([email("consent")]);
    await m.data.deleteAccountData(ids.consent);
    expect(await m.camp.audienceSubscribers({ audience, promotional: true } as never)).toEqual([]);
  });

  it("creates a promotional draft from the Accounts filter, keeps the segment when edited, and only for account managers", async () => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ scope: "app", q: run, verification: "confirmed", label: `Draft ${run}` })) fd.set(k, v);
    operator = users.support;
    await expect(m.actions.createCampaignFromSegment(fd)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = users.manager;
    const digest = await m.actions.createCampaignFromSegment(fd).then(() => "", (e: { digest?: string }) => e.digest ?? "");
    const id = /\/admin\/newsletter\/([^;?]+)/.exec(digest)?.[1];
    expect(id).toBeTruthy();
    const draft = await prisma.newsletter.findUniqueOrThrow({ where: { id } });
    expect(draft).toMatchObject({ status: "DRAFT", promotional: true, sentAt: null, startedAt: null });
    const saved = (draft.audience as { appSegment: { label: string; version: number; createdBy: string; snapshot: { accounts: number } } }).appSegment;
    expect(saved).toMatchObject({ label: `Draft ${run}`, version: 1, createdBy: users.manager.email });
    expect(saved.snapshot.accounts).toBeGreaterThanOrEqual(3);

    const edit = new FormData();
    edit.set("subject", `Edited ${run}`); edit.set("body", "<p>Hello</p>"); edit.set("promotional", "on"); edit.append("aLocales", "pt");
    await m.save.saveCampaign(id!, edit).catch(() => undefined);
    const after = (await prisma.newsletter.findUniqueOrThrow({ where: { id } })).audience as { locales?: string[]; appSegment?: { label: string } };
    expect(after).toMatchObject({ locales: ["pt"], appSegment: { label: `Draft ${run}` } });
    operator = null;
  });
});
