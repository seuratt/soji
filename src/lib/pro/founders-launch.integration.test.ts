import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";

/**
 * APP-555 founders launch against a throwaway local MySQL (real named lock, real unique (wave, seat)):
 *   SOJI_APP555_MYSQL_TEST=1 APP_DB=mysql DATABASE_URL=mysql://root@127.0.0.1:<port>/soji_app555_test vitest run <this file>
 * No e-mail leaves (the mailer is mocked), no DNS (a fake resolver), no Stripe (a fake client; the real sandbox is in
 * founder-bonus.sandbox.integration.test.ts).
 */
const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[] }));
vi.mock("@/lib/mailer", () => ({ sendMailStrict: vi.fn(async (m: { to: string; text: string }) => void mail.sent.push(m)) }));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "dev", sendTransactional: vi.fn(async () => ({ ok: true })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }));

const enabled = process.env.SOJI_APP555_MYSQL_TEST === "1";
const BEFORE = new Date("2026-11-30T20:00:00Z");
const AFTER = new Date("2026-12-02T09:00:00Z");
const run = randomUUID().slice(0, 6);
const email = (k: string) => `app555-${k}-${run}@example.test`;
const secretOf = (to: string) => {
  const m = [...mail.sent].reverse().find((x) => x.to === to)?.text.match(/\/pro\/confirm\/([a-f0-9]{64})/);
  if (!m) throw new Error(`no link for ${to}`);
  return m[1];
};

describe.skipIf(!enabled)("Founders launch (APP-555) · MySQL", () => {
  let w: typeof import("./waitlist");
  let merge: typeof import("./merge-pending");
  let idle: typeof import("./idle-seats");
  let launch: typeof import("./launch-mail");
  let bonus: typeof import("@/lib/app/founder-bonus");
  let audit: typeof import("@/lib/admin/app-audit");

  const seat = (k: string) => prisma.proWaitlist.findUniqueOrThrow({ where: { email: email(k) } });
  // Pending rows whose e-mail link has expired (sent more than 72 h ago), unless a fresher tokenAt is given.
  const OLD_LINK = new Date(BEFORE.getTime() - 5 * 86_400_000);
  const pending = (k: string, consentAt: Date, tokenAt = OLD_LINK) =>
    prisma.proWaitlist.create({ data: { email: email(k), locale: "pt", tokenHash: randomUUID().replace(/-/g, "").padEnd(64, "0"), tokenAt, consentAt, createdAt: consentAt } });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/soji_app555_test" || process.env.APP_DB !== testAppDb()) {
      throw new Error("Use the throwaway local soji_app555_test database");
    }
    assertLocalTestBackends();
    w = await import("./waitlist");
    merge = await import("./merge-pending");
    idle = await import("./idle-seats");
    launch = await import("./launch-mail");
    bonus = await import("@/lib/app/founder-bonus");
    audit = await import("@/lib/admin/app-audit");
    await prisma.proWaitlist.deleteMany({});
    await prisma.appSetting.deleteMany({ where: { key: { in: [merge.MERGE_PREVIEW_KEY, bonus.BONUS_COUPON_KEY, bonus.BONUS_MONTHLY_KEY] } } });
    // Group 1 already full with 50 seats confirmed by e-mail before the deadline.
    await prisma.proWaitlist.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        email: email(`g1-${i + 1}`), locale: "pt", tokenHash: `${run}${String(i).padStart(4, "0")}`.padEnd(64, "a"), tokenAt: BEFORE, consentAt: BEFORE,
        confirmedAt: BEFORE, wave: 1, seat: i + 1,
      })),
    });
  });

  afterAll(async () => {
    if (!enabled) return;
    await prisma.proWaitlist.deleteMany({ where: { email: { contains: `-${run}@` } } });
    await prisma.academyLearner.deleteMany({ where: { email: { contains: `-${run}@` } } });
    await prisma.adminAccessLog.deleteMany({ where: { accountId: "pro-waitlist" } });
  });

  beforeEach(() => vi.unstubAllEnvs());

  it("F1: signing up again after the deadline keeps the first consent date, and the seat lands in group 1 (past 50, D1)", async () => {
    await w.joinWaitlist({ email: email("f1"), locale: "pt", source: "hero", now: BEFORE });
    const first = await seat("f1");
    await w.joinWaitlist({ email: email("f1"), locale: "pt", source: "hero", now: AFTER });
    const again = await seat("f1");
    expect(again.consentAt.toISOString()).toBe(BEFORE.toISOString());
    expect(again.tokenHash).not.toBe(first.tokenHash);
    expect(again.tokenAt.toISOString()).toBe(AFTER.toISOString());
    expect(await w.confirmToken(secretOf(email("f1")), AFTER)).toEqual({ state: "confirmed", wave: 1, seat: 51 });
    expect(await w.seatsGiven()).toBe(50);
  });

  it("D3: a sign-up after the deadline starts group 2 at seat 1 even with group 1 past 50; group 1 keeps growing for older sign-ups", async () => {
    await w.joinWaitlist({ email: email("late1"), locale: "en", source: "hero", now: AFTER });
    expect(await w.confirmToken(secretOf(email("late1")), AFTER)).toEqual({ state: "confirmed", wave: 2, seat: 1 });
    await w.joinWaitlist({ email: email("old2"), locale: "pt", source: "hero", now: BEFORE });
    expect(await w.confirmToken(secretOf(email("old2")), AFTER)).toEqual({ state: "confirmed", wave: 1, seat: 52 });
    expect(await w.seatsGiven()).toBe(51);
    expect((await w.waitlistState(AFTER))).toMatchObject({ wave: 2, taken: 1, left: 49 });
  });

  it("eight confirmations at once get eight different, consecutive seats (lock held until commit)", async () => {
    const keys = Array.from({ length: 8 }, (_, i) => `burst${i}`);
    for (const k of keys) await w.joinWaitlist({ email: email(k), locale: "pt", source: "hero", now: BEFORE });
    const results = await Promise.all(keys.map((k) => w.confirmToken(secretOf(email(k)), AFTER)));
    const seats = results.map((r) => (r.state === "confirmed" ? r.seat : null)).sort((a, b) => a! - b!);
    expect(new Set(seats).size).toBe(8);
    expect(seats[7]! - seats[0]!).toBe(7);
    await prisma.proWaitlist.deleteMany({ where: { email: { in: keys.map(email) } } });
  });

  it("Juntar pendentes: dry run with a fake resolver, then only clean rows are placed, admin-bf, audited, under the lock", async () => {
    await pending("m-ok1", new Date(BEFORE.getTime() - 60_000));
    await pending("m-ok2", BEFORE);
    await prisma.proWaitlist.create({ data: { email: `app555-typo-${run}@gmial.com`, locale: "pt", tokenHash: `typo${run}`.padEnd(64, "b"), tokenAt: OLD_LINK, consentAt: BEFORE } });
    await prisma.proWaitlist.create({ data: { email: `app555-nomx-${run}@nomx.test`, locale: "pt", tokenHash: `nomx${run}`.padEnd(64, "c"), tokenAt: OLD_LINK, consentAt: BEFORE } });
    await pending("m-late", AFTER);
    await prisma.proWaitlist.create({ data: { email: `app555-late1+again-${run}@example.test`.replace(`+again-${run}`, `-${run}+again`), locale: "en", tokenHash: `dup${run}`.padEnd(64, "d"), tokenAt: OLD_LINK, consentAt: AFTER } });
    // A link sent an hour ago is still valid: left for the person to confirm (M2).
    await pending("m-fresh", BEFORE, new Date(AFTER.getTime() - 3_600_000));
    const looked: string[] = [];
    const resolver = async (d: string) => (looked.push(d), d === "nomx.test" ? [] : [{ exchange: `mx.${d}` }]);
    const preview = await merge.previewMerge("admin@example.test", resolver, AFTER);
    expect(new Set(looked)).toEqual(new Set(["example.test", "gmial.com", "nomx.test"]));
    const flags = Object.fromEntries(await Promise.all(preview.rows.map(async (r) => [(await prisma.proWaitlist.findUniqueOrThrow({ where: { id: r.id } })).email.replace(`-${run}`, ""), r.flags])));
    expect(flags).toMatchObject({ "app555-m-ok1@example.test": [], "app555-m-ok2@example.test": [], "app555-typo@gmial.com": ["typo"], "app555-nomx@nomx.test": ["no_mx"], "app555-m-late@example.test": [], "app555-m-fresh@example.test": ["link_valid"] });
    expect(Object.entries(flags).find(([k]) => k.includes("+again"))?.[1]).toEqual(["duplicate"]);
    // Nothing changed yet.
    expect((await seat("m-ok1")).confirmedAt).toBeNull();

    // A normal confirmation racing with the merge never shares a seat (same lock, unique (wave, seat)).
    await w.joinWaitlist({ email: email("race"), locale: "pt", source: "hero", now: BEFORE });
    const now = new Date(AFTER.getTime() + 60_000);
    const [result, raced] = await Promise.all([
      merge.applyMerge(preview.at, (tx, summary) => audit.recordAppAdminAudit(tx, null, { targetId: "pro-waitlist", targetType: "FOUNDER_LIST", action: "FOUNDER_MERGE", field: summary, reason: "test" }), now),
      w.confirmToken(secretOf(email("race")), now),
    ]);
    expect(result).toMatchObject({ state: "applied", group1: 2, group2: 1, launchList: 0, skipped: 4 });
    expect((await seat("m-fresh")).confirmedAt).toBeNull();
    expect(raced).toMatchObject({ state: "confirmed", wave: 1 });
    const g1 = await prisma.proWaitlist.findMany({ where: { wave: 1, seat: { gt: 52 } }, orderBy: { seat: "asc" }, select: { email: true, seat: true, confirmedBy: true } });
    expect(g1.map((r) => r.seat)).toEqual([53, 54, 55]);
    expect(g1.filter((r) => r.confirmedBy === "admin-bf").map((r) => r.email).sort()).toEqual([email("m-ok1"), email("m-ok2")].sort());
    expect(await seat("m-late")).toMatchObject({ wave: 2, seat: 2, confirmedBy: "admin-bf" });
    expect((await prisma.proWaitlist.findFirstOrThrow({ where: { email: { startsWith: `app555-typo-${run}` } } })).confirmedAt).toBeNull();
    expect((await prisma.proWaitlist.findFirstOrThrow({ where: { email: { startsWith: `app555-nomx-${run}` } } })).confirmedAt).toBeNull();
    // On Supabase the audit row commits in AdminAuditOutbox with the write and is copied to MySQL by the flush (as in production).
    await audit.flushAdminAuditOutbox();
    const log = await prisma.adminAccessLog.findFirstOrThrow({ where: { accountId: "pro-waitlist", action: "FOUNDER_MERGE" } });
    expect(log.field).toBe("admin-bf g1=2 g2=1 list=0 skip=4");
    // The preview is consumed: confirming it again changes nothing.
    expect(await merge.applyMerge(preview.at, async () => {}, now)).toEqual({ state: "stale" });
    expect(mail.sent.filter((m) => m.to.includes("m-ok"))).toHaveLength(0); // nothing was e-mailed
  });

  it("'não fui eu': the prepared leave link releases an admin-merged seat; its number is never reused", async () => {
    const row = await seat("m-ok2");
    const url = await launch.prepareLeaveLink(row.id);
    const secret = url!.match(/confirm\/([a-f0-9]{64})$/)![1];
    const before = await w.seatsGiven();
    expect(await w.leaveWaitlist(secret)).toBe("removed");
    const gone = await prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } });
    expect(gone.email).toBe(`${w.REMOVED_PREFIX}${row.id}`);
    expect(gone.forfeitedAt).not.toBeNull();
    expect(gone.seat).toBe(row.seat);
    expect(await w.seatsGiven()).toBe(before);
  });

  it("'sair' on a paying admin-added row keeps the seat and the e-mail, and only stops list e-mails (M3)", async () => {
    const row = await seat("m-ok1");
    await prisma.proWaitlist.update({ where: { id: row.id }, data: { convertedAt: new Date() } });
    const url = await launch.prepareLeaveLink(row.id);
    expect(await w.leaveWaitlist(url!.match(/confirm\/([a-f0-9]{64})$/)![1])).toBe("kept");
    const kept = await seat("m-ok1");
    expect(kept).toMatchObject({ email: email("m-ok1"), forfeitedAt: null, seat: row.seat });
    expect(kept.listOptOutAt).not.toBeNull();
    const to = (await launch.launchMailRecipients()).map((r) => r.email);
    expect(to).not.toContain(email("m-ok1"));
    expect(to).not.toContain(email("m-ok2")); // released by "não fui eu"
    expect(to).toContain(email("m-late"));
    expect(to).toContain(email("g1-1")); // Pedro 08/12: people who confirmed by e-mail get the launch e-mail too
    await prisma.proWaitlist.update({ where: { id: row.id }, data: { convertedAt: null, listOptOutAt: null } });
  });

  it("idle admin seats: nothing while off or before day 30; then only rows with no App sign-in since launch are released", async () => {
    const launchAt = new Date("2026-12-10T00:00:00Z");
    const day31 = new Date(launchAt.getTime() + 31 * 86_400_000);
    expect(await idle.releaseIdleAdminSeats(day31, { on: false, launchAt })).toBeNull();
    expect(await idle.releaseIdleAdminSeats(new Date(launchAt.getTime() + 29 * 86_400_000), { on: true, launchAt })).toBeNull();
    const acc = await prisma.academyLearner.create({ data: { email: email("m-ok1"), name: "x", src: "app", createdAt: new Date("2026-12-01") } });
    if (testAppDb() === "supabase") await (prisma as unknown as { appAuthSession: { create: (a: unknown) => Promise<unknown> } }).appAuthSession.create({ data: { id: randomUUID(), accountId: acc.id, createdAt: new Date("2026-12-20") } });
    else await prisma.academySession.create({ data: { learnerId: acc.id, tokenHash: `s${run}`.padEnd(64, "e"), lastSeenAt: new Date("2026-12-20") } });
    const out = await idle.releaseIdleAdminSeats(day31, { on: true, launchAt });
    expect(out).toEqual({ released: 1, checked: 2 });
    expect((await seat("m-ok1")).forfeitedAt).toBeNull();
    expect((await seat("m-late")).forfeitedAt?.toISOString()).toBe(day31.toISOString());
  });

  it("Pedro 08/12: the merge puts a pending sign-up after the deadline in group 2 even when group 2 is full (never the launch list)", async () => {
    const last = (await prisma.proWaitlist.findFirst({ where: { wave: 2 }, orderBy: { seat: "desc" }, select: { seat: true } }))?.seat ?? 0;
    await prisma.proWaitlist.createMany({
      data: Array.from({ length: 50 - last }, (_, i) => ({
        email: email(`g2-${i}`), locale: "en", tokenHash: `g2${run}${String(i).padStart(4, "0")}`.padEnd(64, "e"), tokenAt: AFTER, consentAt: AFTER,
        confirmedAt: AFTER, wave: 2, seat: last + i + 1,
      })),
    });
    await pending("m-late2", new Date(AFTER.getTime() + 1000));
    const now = new Date(AFTER.getTime() + 120_000);
    const preview = await merge.previewMerge("admin@example.test", null, now);
    const result = await merge.applyMerge(preview.at, async () => {}, now);
    expect(result).toMatchObject({ state: "applied", group2: 1, launchList: 0 });
    expect(await seat("m-late2")).toMatchObject({ wave: 2, seat: 51, confirmedBy: "admin-bf" });
  });

  it("Pedro 08/12: launch e-mail in batches: every seat holder once, never twice, failures kept apart", async () => {
    await prisma.appSetting.deleteMany({ where: { key: launch.LAUNCH_SENT_KEY } });
    const all = await launch.launchMailRecipients(2000);
    const to: string[] = [];
    const fail = email("g1-2");
    const fake = async (m: { to: string; html: string }) => {
      to.push(m.to);
      expect(m.html).toContain("hiring.sojistudio.com");
      return m.to === fail ? { ok: false, provider: "dev", error: "boom" } : { ok: true, provider: "dev" };
    };
    const first = await launch.sendLaunchBatch(20, fake);
    expect(first).toEqual({ sent: 19, failed: 1 });
    let guard = 0;
    while ((await launch.launchMailProgress()).left > 0 && guard++ < 20) await launch.sendLaunchBatch(20, fake);
    expect(new Set(to).size).toBe(to.length); // nobody twice
    expect(to.length).toBe(all.length);
    expect(await launch.launchMailProgress()).toMatchObject({ total: all.length, sent: all.length - 1, failed: 1, left: 0 });
    expect(await launch.sendLaunchBatch(20, fake)).toEqual({ sent: 0, failed: 0 });
    await prisma.appSetting.deleteMany({ where: { key: launch.LAUNCH_SENT_KEY } });
  });

  describe("free month on the first paid invoice (fake Stripe)", () => {
    const calls: { id: string; params: Record<string, unknown>; key?: string }[] = [];
    let fail = false;
    // Stateful fake (r3: the free month is written through the ledger, which reads the subscription back).
    const subs = new Map<string, Record<string, unknown> & { items: { data: { current_period_end: number }[] }; metadata: Record<string, string> }>();
    const stripe = {
      coupons: { retrieve: vi.fn(async () => ({ valid: true, percent_off: 100, duration: "once" })) },
      subscriptions: {
        retrieve: vi.fn(async (id: string) => structuredClone(subs.get(id))),
        update: vi.fn(async (id: string, params: Record<string, unknown>, opts?: { idempotencyKey?: string }) => {
          if (fail) throw new Error("stripe down");
          calls.push({ id, params, key: opts?.idempotencyKey });
          const cur = subs.get(id);
          if (cur) {
            if (typeof params.trial_end === "number") {
              Object.assign(cur, { trial_end: params.trial_end, status: "trialing" });
              cur.items.data[0].current_period_end = params.trial_end;
            }
            if (params.metadata) Object.assign(cur.metadata, params.metadata);
          }
          return structuredClone(cur) ?? { id, status: params.trial_end ? "trialing" : "active" };
        }),
      },
    } as unknown as Stripe;
    const sub = (rowId: string, interval: "month" | "year", periodEnd = Date.UTC(2027, 0, 10) / 1000) => {
      const s = { id: `sub_${rowId}`, status: "active", cancel_at_period_end: false, trial_end: null, metadata: { founderSeatId: rowId, group: "1" }, items: { data: [{ current_period_end: periodEnd, price: { recurring: { interval } } }] } };
      if (!subs.has(s.id) || !subs.get(s.id)!.metadata.founderBonus) subs.set(s.id, structuredClone(s));
      return structuredClone(subs.get(s.id)) as unknown as Stripe.Subscription;
    };
    const inv = (reason = "subscription_create") => ({ billing_reason: reason, status_transitions: { paid_at: Date.UTC(2026, 11, 10) / 1000 } }) as unknown as Stripe.Invoice;

    it("monthly in coupon mode: coupon from the setting, applied once; a Stripe error releases the claim", async () => {
      await prisma.appSetting.upsert({ where: { key: bonus.BONUS_COUPON_KEY }, create: { key: bonus.BONUS_COUPON_KEY, value: "coupon_fake_test" }, update: { value: "coupon_fake_test" } });
      await prisma.appSetting.upsert({ where: { key: bonus.BONUS_MONTHLY_KEY }, create: { key: bonus.BONUS_MONTHLY_KEY, value: "coupon" }, update: { value: "coupon" } });
      const row = await seat("f1");
      const acc = { id: "acc-f1", email: email("f1"), founderWindowEndsAt: null };
      fail = true;
      await expect(bonus.applyFounderBonus(inv(), sub(row.id, "month"), stripe, acc)).rejects.toThrow("stripe down");
      expect((await seat("f1")).bonusAppliedAt).toBeNull();
      fail = false;
      expect(await bonus.applyFounderBonus(inv("subscription_cycle"), sub(row.id, "month"), stripe, acc)).toEqual({ skip: "not_first_invoice" });
      const out = await bonus.applyFounderBonus(inv(), sub(row.id, "month"), stripe, acc);
      expect("applied" in out && out.applied).toBe("coupon");
      expect(calls.at(-1)).toMatchObject({ id: `sub_${row.id}`, params: { discounts: [{ coupon: "coupon_fake_test" }] } });
      expect((await seat("f1")).bonusAppliedAt).not.toBeNull();
      expect((await seat("f1")).bonusPaidUntil?.toISOString()).toBe(new Date(Date.UTC(2027, 0, 10)).toISOString());
      expect(calls.at(-1)?.params.metadata).toMatchObject({ founderBonus: "month", founderBonusPaidUntil: String(Date.UTC(2027, 0, 10) / 1000) });
      expect(await bonus.applyFounderBonus(inv(), sub(row.id, "month"), stripe, acc)).toEqual({ skip: "already" });
      expect(calls.filter((c) => c.id === `sub_${row.id}`)).toHaveLength(1);
    });

    it("monthly by default: no coupon needed, the next charge moves one month later", async () => {
      await prisma.appSetting.deleteMany({ where: { key: { in: [bonus.BONUS_MONTHLY_KEY, bonus.BONUS_COUPON_KEY] } } });
      await w.joinWaitlist({ email: email("m-default"), locale: "pt", source: "hero", now: BEFORE });
      await w.confirmToken(secretOf(email("m-default")), AFTER);
      const row = await seat("m-default");
      const out = await bonus.applyFounderBonus(inv(), sub(row.id, "month", Date.UTC(2027, 0, 31) / 1000), stripe, { id: "acc-md", email: email("m-default"), founderWindowEndsAt: null });
      expect("applied" in out && out.applied).toBe("extend");
      expect(calls.at(-1)?.params).toMatchObject({ trial_end: Date.UTC(2027, 1, 28) / 1000, proration_behavior: "none", metadata: { founderBonus: "month" } });
    });

    it("yearly, account with another e-mail linked to the row: renewal moved one month, no proration", async () => {
      const row = await seat("old2");
      const acc = await prisma.academyLearner.create({ data: { email: email("other-mail"), name: "y", src: "app" } });
      await prisma.proWaitlist.update({ where: { id: row.id }, data: { accountId: acc.id } });
      const out = await bonus.applyFounderBonus(inv(), sub(row.id, "year", Date.UTC(2027, 11, 10) / 1000), stripe, { id: acc.id, email: acc.email, founderWindowEndsAt: null });
      expect("applied" in out && out.applied).toBe("extend");
      expect(calls.at(-1)?.params).toMatchObject({ trial_end: Date.UTC(2028, 0, 10) / 1000, proration_behavior: "none" });
    });

    it("removing the bonus (early cancel) marks the row; it is never applied again (round 2)", async () => {
      const row = await seat("f1");
      expect(row.bonusAppliedAt).not.toBeNull();
      const paidUntil = Math.floor(Date.now() / 1000) + 10 * 86_400;
      const s = { id: `sub_${row.id}`, status: "trialing", cancel_at_period_end: true, cancel_at: null, trial_end: paidUntil + 30 * 86_400, metadata: { founderBonus: "month", founderBonusPaidUntil: String(paidUntil), founderSeatId: row.id } } as unknown as Stripe.Subscription;
      expect(await bonus.revokeFounderBonus(s, stripe, "cancel")).not.toBeNull();
      const after = await seat("f1");
      expect(after.bonusRemovedAt).not.toBeNull();
      expect(after.bonusAppliedAt?.toISOString()).toBe(row.bonusAppliedAt!.toISOString());
      expect(bonus.bonusPromised(after)).toBe(false);
      expect(await bonus.applyFounderBonus(inv(), sub(row.id, "month"), stripe, { id: "acc-f1", email: email("f1") })).toEqual({ skip: "already" });
    });

    it("no bonus: group 2, paid after the window, admin row released", async () => {
      const g2 = await seat("late1");
      expect(await bonus.applyFounderBonus(inv(), sub(g2.id, "month"), stripe, { id: "x", email: email("late1"), founderWindowEndsAt: null })).toEqual({ skip: "not_eligible" });
      const r = await seat("m-ok1");
      expect(await bonus.applyFounderBonus(inv(), sub(r.id, "month"), stripe, { id: "y", email: email("m-ok1"), founderWindowEndsAt: new Date(Date.UTC(2026, 11, 9)) })).toEqual({ skip: "after_window" });
    });
  });
});
