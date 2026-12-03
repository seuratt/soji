import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";

/**
 * APP-555 r3 · founder free month and invite days both move Stripe's trial_end, through the subscription extension ledger and
 * a per-subscription lock. Throwaway local MySQL + a stateful fake Stripe with Stripe's idempotency rules (same key + same body →
 * replay; same key + other body → error) and random latency, so concurrent writers really interleave:
 *   SOJI_APP555_MYSQL_TEST=1 APP_DB=mysql DATABASE_URL=mysql://root@127.0.0.1:<port>/soji_app555_test vitest run <this file>
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "dev", sendTransactional: vi.fn(async () => ({ ok: true })) }));

const enabled = process.env.SOJI_APP555_MYSQL_TEST === "1";
const DAY = 86_400;
const BEFORE = new Date("2026-11-29T12:00:00Z");
const run = randomUUID().slice(0, 6);
const pause = () => new Promise((r) => setTimeout(r, Math.floor(Math.random() * 15)));

function fakeStripe(paidEnd: number) {
  const sub = { id: `sub_${randomUUID().slice(0, 8)}`, status: "active", cancel_at_period_end: false, cancel_at: null as number | null, trial_end: null as number | null, metadata: {} as Record<string, string>, items: { data: [{ current_period_end: paidEnd, current_period_start: paidEnd - 30 * DAY, price: { recurring: { interval: "month" } } }] } };
  const seen = new Map<string, string>();
  const calls: { key?: string; body: Record<string, unknown>; replay: boolean }[] = [];
  let fail = 0;
  let failAfter = 0;
  const update = async (_id: string, p: Record<string, unknown>, o?: { idempotencyKey?: string }) => {
    await pause();
    if (fail > 0) {
      fail--;
      throw new Error("stripe down");
    }
    const body = JSON.stringify(p);
    const prev = o?.idempotencyKey ? seen.get(o.idempotencyKey) : undefined;
    if (prev && prev !== body) throw new Error("idempotency_error");
    calls.push({ key: o?.idempotencyKey, body: p, replay: !!prev });
    if (!prev) {
      if (o?.idempotencyKey) seen.set(o.idempotencyKey, body);
      if (typeof p.trial_end === "number") {
        sub.trial_end = p.trial_end;
        sub.items.data[0].current_period_end = p.trial_end;
        sub.status = "trialing";
        // Like Stripe (sandbox 02/12): a cancel at period end becomes an explicit cancel_at at the new end.
        if (sub.cancel_at_period_end) Object.assign(sub, { cancel_at_period_end: false, cancel_at: p.trial_end });
      }
      if (typeof p.cancel_at === "number") sub.cancel_at = p.cancel_at;
      if (p.metadata) Object.assign(sub.metadata, p.metadata);
    }
    await pause();
    if (failAfter > 0) {
      failAfter--;
      throw new Error("lost answer"); // Stripe executed the request, we never heard back
    }
    return structuredClone(sub);
  };
  const retrieve = async () => {
    await pause();
    return structuredClone(sub);
  };
  const client = { subscriptions: { retrieve, update }, coupons: { retrieve: async () => null } };
  /** A normal renewal: the extension ran out, the next period was paid (30 days here), status back to active. */
  const renew = () => {
    const end = Math.max(sub.trial_end ?? 0, sub.items.data[0].current_period_end);
    Object.assign(sub, { trial_end: null, status: "active" });
    sub.items.data[0].current_period_start = end;
    sub.items.data[0].current_period_end = end + 30 * DAY;
    return end + 30 * DAY;
  };
  return { sub, calls, client, renew, failNext: (n = 1) => (fail = n), failAfterNext: (n = 1) => (failAfter = n) };
}

describe.skipIf(!enabled)("Founder free month × invite days (APP-555 r3)", () => {
  let bonus: typeof import("./founder-bonus");
  let game: typeof import("./gamification/phase2-service");
  let ext: typeof import("./subscription-extensions");

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/soji_app555_test" || process.env.APP_DB !== testAppDb()) throw new Error("Use the throwaway local soji_app555_test database");
    assertLocalTestBackends();
    bonus = await import("./founder-bonus");
    game = await import("./gamification/phase2-service");
    ext = await import("./subscription-extensions");
  });
  afterAll(async () => {
    if (!enabled) return;
    const accs = await prisma.academyLearner.findMany({ where: { email: { contains: `-${run}@` } }, select: { id: true } });
    await prisma.subscriptionExtension.deleteMany({ where: { accountId: { in: accs.map((a) => a.id) } } });
    await prisma.proReferral.deleteMany({ where: { accountId: { in: accs.map((a) => a.id) } } });
    await prisma.proWaitlist.deleteMany({ where: { email: { contains: `-${run}@` } } });
    await prisma.academyLearner.deleteMany({ where: { email: { contains: `-${run}@` } } });
  });

  const founder = async (name: string, paidEnd: number) => {
    const acc = await prisma.academyLearner.create({ data: { email: `r3-${name}-${run}@example.test`, name, src: "app", plan: "ACTIVE" } });
    const row = await prisma.proWaitlist.create({
      data: { email: acc.email, locale: "pt", tokenHash: randomUUID().replace(/-/g, "").padEnd(64, "0"), tokenAt: BEFORE, consentAt: BEFORE, confirmedAt: BEFORE, wave: 1, seat: 2000 + Math.floor(Math.random() * 90_000) },
    });
    const f = fakeStripe(paidEnd);
    f.sub.metadata = { kind: "app", accountId: acc.id, founderSeatId: row.id, group: "1" };
    const inv = { billing_reason: "subscription_create", status_transitions: { paid_at: paidEnd - 30 * DAY }, lines: { data: [{ period: { end: paidEnd } }] } } as unknown as Stripe.Invoice;
    const applyBonus = async () => bonus.applyFounderBonus(inv, (await f.client.subscriptions.retrieve()) as unknown as Stripe.Subscription, f.client as unknown as Stripe, { id: acc.id, email: acc.email });
    const invite = () => prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `inv-${run}-${randomUUID().slice(0, 8)}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    const push = (refId: string) => game.extendRenewal(f.client as unknown as import("./gamification/phase2-service").StripeSubs, f.sub.id, 7, refId);
    const revoke = async (now: Date) => bonus.revokeFounderBonus((await f.client.subscriptions.retrieve()) as unknown as Stripe.Subscription, f.client as unknown as Stripe, "cancel", now);
    const info = async () => (await bonus.extensionInfoFor([{ id: acc.id, email: acc.email, subscriptionId: f.sub.id, periodEnd: new Date(ext.currentEnd(f.sub)! * 1000) }])).get(acc.id);
    return { acc, row, f, applyBonus, invite, push, revoke, info };
  };

  const P = Math.floor(Date.now() / 1000) + 20 * DAY;
  const inMonth1 = new Date((P - 10 * DAY) * 1000);

  it("bonus then invite: the 7 days land after the free month; retries add nothing", async () => {
    const x = await founder("b-then-i", P);
    expect("applied" in (await x.applyBonus())).toBe(true);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P));
    const ref = await x.invite();
    await x.push(ref.id);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P) + 7 * DAY);
    const calls = x.f.calls.length;
    await x.push(ref.id);
    expect(await x.applyBonus()).toEqual({ skip: "already" });
    expect(x.f.calls.length).toBe(calls);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P) + 7 * DAY);
  });

  it("invite then bonus: the free month starts after the invite days", async () => {
    const x = await founder("i-then-b", P);
    await x.push((await x.invite()).id);
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    expect("applied" in (await x.applyBonus())).toBe(true);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P + 7 * DAY));
    expect((await x.info())?.segments.map((s) => s.kind)).toEqual(["INVITE", "BONUS"]);
  });

  it("bonus + invite, then a month-1 cancel: only the bonus month is removed; the labels follow; a retry changes nothing", async () => {
    const x = await founder("cancel", P);
    await x.applyBonus();
    await x.push((await x.invite()).id);
    x.f.sub.cancel_at_period_end = true;
    expect(await x.revoke(inMonth1)).not.toBeNull();
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    expect(x.f.sub.metadata.founderBonus).toBe("removed");
    const info = (await x.info())!;
    expect([info.inviteDays, info.bonusRemoved, info.segments]).toEqual([7, true, [{ kind: "INVITE", from: P, to: P + 7 * DAY }]]);
    // After the removal the invite days sit right after the paid date (CVM-M1: no stale target).
    expect(bonus.billingPhase({ status: "trialing", now: new Date((P + 2 * DAY) * 1000), ...info })).toBe("invite");
    expect(bonus.billingPhase({ status: "trialing", now: new Date((P + 9 * DAY) * 1000), ...info })).toBeNull();
    const calls = x.f.calls.length;
    expect(await x.revoke(inMonth1)).toBeNull();
    expect(x.f.calls.length).toBe(calls);
  });

  it("CVM-I1: the first-payment webhook and the invite job at the same moment, 10 times: both rewards survive every time", async () => {
    for (let i = 0; i < 10; i++) {
      const x = await founder(`race${i}`, P);
      const ref = await x.invite();
      await Promise.all([x.applyBonus(), x.push(ref.id)]);
      const rows = await prisma.subscriptionExtension.findMany({ where: { subscriptionId: x.f.sub.id } });
      const bonusRow = rows.find((r) => r.kind === "BONUS")!;
      expect(rows.map((r) => r.kind).sort()).toEqual(["BONUS", "INVITE"]);
      // Paid end + the free month (its length depends on where it started) + 7 invite days.
      expect(x.f.sub.trial_end).toBe(P + bonusRow.seconds + 7 * DAY);
    }
  });

  it("retries after a Stripe failure converge, and a write that slipped past is repaired", async () => {
    const x = await founder("retry", P);
    x.f.failNext();
    await expect(x.applyBonus()).rejects.toThrow("stripe down");
    // Two phases: the month stays recorded PENDING (it already counts for the date); the retry finishes it.
    expect(await prisma.subscriptionExtension.findMany({ where: { subscriptionId: x.f.sub.id }, select: { kind: true, status: true } })).toEqual([{ kind: "BONUS", status: "PENDING" }]);
    await x.push((await x.invite()).id);
    expect("applied" in (await x.applyBonus())).toBe(true);
    // The month was recorded at the paid date (before the invite), so it starts there and the invite follows it.
    const month = bonus.addMonth(P) - P;
    expect(x.f.sub.trial_end).toBe(P + month + 7 * DAY);
    expect(await prisma.subscriptionExtension.count({ where: { subscriptionId: x.f.sub.id, status: "PENDING" } })).toBe(0);
    // Someone outside the ledger moves the date back (e.g. a lost write): the next change repairs it to the derived date.
    x.f.sub.trial_end = P + 7 * DAY;
    x.f.sub.items.data[0].current_period_end = P + 7 * DAY;
    await x.push((await x.invite()).id);
    expect(x.f.sub.trial_end).toBe(P + month + 14 * DAY);
    // Removal fails once, then is retried: the ledger is rolled back, the retry applies it once.
    x.f.sub.cancel_at_period_end = true;
    x.f.failNext();
    await expect(x.revoke(inMonth1)).rejects.toThrow("stripe down");
    expect(await x.revoke(inMonth1)).not.toBeNull();
    expect(x.f.sub.trial_end).toBe(P + 14 * DAY);
    expect(x.f.sub.cancel_at).toBe(P + 14 * DAY); // the scheduled cancel moved back by the month only
  });

  it("CVM-M2: applied invites are in the ledger, not a short metadata list: an old invite retried after many others is a no-op", async () => {
    const x = await founder("many", P);
    const first = await x.invite();
    await x.push(first.id);
    for (let i = 0; i < 11; i++) await x.push((await x.invite()).id);
    expect(x.f.sub.trial_end).toBe(P + 12 * 7 * DAY);
    await x.push(first.id);
    expect(x.f.sub.trial_end).toBe(P + 12 * 7 * DAY);
  });

  it("CVM2-I1: Stripe accepted the write but the answer was lost; the retry replays the same key: exactly +7 days / +1 month", async () => {
    const x = await founder("lost-invite", P);
    const ref = await x.invite();
    x.f.failAfterNext();
    await expect(x.push(ref.id)).rejects.toThrow("lost answer");
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    await x.push(ref.id);
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    // The retry finds Stripe already at the derived date: nothing is sent twice.
    expect(x.f.calls.filter((c) => c.key?.startsWith("soji-ext-"))).toHaveLength(1);
    const y = await founder("lost-bonus", P);
    y.f.failAfterNext();
    await expect(y.applyBonus()).rejects.toThrow("lost answer");
    expect(y.f.sub.trial_end).toBe(bonus.addMonth(P));
    expect("applied" in (await y.applyBonus())).toBe(true); // the webhook retry
    expect(y.f.sub.trial_end).toBe(bonus.addMonth(P));
    expect(await y.applyBonus()).toEqual({ skip: "already" });
    expect(await prisma.subscriptionExtension.findMany({ where: { subscriptionId: y.f.sub.id }, select: { status: true } })).toEqual([{ status: "APPLIED" }]);
  });

  it("CVM2-I2: earned invite days are honoured with a scheduled cancel, in both orders", async () => {
    // Cancel in month 1 (bonus removed, cancel_at = paid date), then an invite: cancel_at moves +7 days with the renewal.
    const a = await founder("cancel-then-invite", P);
    await a.applyBonus();
    a.f.sub.cancel_at_period_end = true;
    await a.revoke(inMonth1);
    expect([a.f.sub.trial_end, a.f.sub.cancel_at]).toEqual([P, P]);
    await a.push((await a.invite()).id);
    expect([a.f.sub.trial_end, a.f.sub.cancel_at]).toEqual([P + 7 * DAY, P + 7 * DAY]);
    // Invite first, then a cancel in month 1: the removal moves cancel_at back by the free month only.
    const b = await founder("invite-then-cancel", P);
    await b.applyBonus();
    await b.push((await b.invite()).id);
    b.f.sub.cancel_at = ext.currentEnd(b.f.sub); // the portal cancel, as Stripe keeps it after trial_end moved
    await b.revoke(inMonth1);
    expect([b.f.sub.trial_end, b.f.sub.cancel_at]).toEqual([P + 7 * DAY, P + 7 * DAY]);
  });

  it("CVM2-I3: the renewal ledger is in the account export and leaves with the account", async () => {
    const { exportAccount, deleteAccountData } = await import("./account-data");
    const x = await founder("delete", P);
    await x.applyBonus();
    await x.push((await x.invite()).id);
    await prisma.academyLearner.update({ where: { id: x.acc.id }, data: { stripeSubId: x.f.sub.id } });
    const exported = await exportAccount(x.acc.id);
    expect(exported?.renewalExtensions.map((r) => [r.kind, r.status])).toEqual([["founder_free_month", "APPLIED"], ["invite_days", "APPLIED"]]);
    // MySQL keeps a lock row per subscription; PostgreSQL uses a transaction advisory lock (no row).
    expect(await prisma.subscriptionLock.count({ where: { subscriptionId: x.f.sub.id } })).toBe(testAppDb() === "supabase" ? 0 : 1);
    await deleteAccountData(x.acc.id);
    expect(await prisma.subscriptionExtension.count({ where: { accountId: x.acc.id } })).toBe(0);
    expect(await prisma.subscriptionLock.count({ where: { subscriptionId: x.f.sub.id } })).toBe(0);
  });

  it("R3-I1: removing the free month while an invite is pushed, 10 times: always paid + 7 days, bonus removed, cancel_at with it", async () => {
    for (let n = 0; n < 10; n++) {
      const x = await founder(`rm-race${n}`, P);
      await x.applyBonus();
      x.f.sub.cancel_at_period_end = true;
      const ref = await x.invite();
      await Promise.all([x.revoke(inMonth1), x.push(ref.id)]);
      expect([x.f.sub.trial_end, x.f.sub.cancel_at], `round ${n}`).toEqual([P + 7 * DAY, P + 7 * DAY]);
      const rows = await prisma.subscriptionExtension.findMany({ where: { subscriptionId: x.f.sub.id }, orderBy: { kind: "asc" } });
      expect(rows.map((r) => [r.kind, !!r.removedAt, r.status, r.paidEnd.getTime() / 1000])).toEqual([["BONUS", true, "APPLIED", P], ["INVITE", false, "APPLIED", P]]);
    }
  });

  it("R3-I2: invite push fails before Stripe, Stripe renews, the daily retry adds the days after the new paid end (never earlier)", async () => {
    const x = await founder("stale", P);
    const ref = await x.invite();
    x.f.failNext();
    await expect(x.push(ref.id)).rejects.toThrow("stripe down");
    const newPaidEnd = x.f.renew();
    await x.push(ref.id);
    expect(x.f.sub.trial_end).toBe(newPaidEnd + 7 * DAY);
    const row = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: ref.id } } });
    expect([row.paidEnd.getTime() / 1000, row.status]).toEqual([newPaidEnd, "APPLIED"]);
  });

  it("hard guard: an addition never moves the date earlier than the current end", async () => {
    const x = await founder("guard", P);
    await x.applyBonus();
    // Something already put the renewal far later (e.g. support): the invite is recorded but the date never goes back.
    x.f.sub.trial_end = P + 200 * DAY;
    x.f.sub.items.data[0].current_period_end = P + 200 * DAY;
    await x.push((await x.invite()).id);
    expect(x.f.sub.trial_end).toBe(P + 200 * DAY);
  });

  it("daily reconcile: a PENDING row older than 1 h is re-driven; an unresolvable one becomes VOID; labels count only APPLIED", async () => {
    const { reconcilePendingExtensions } = await import("./extension-reconcile");
    const x = await founder("reconcile", P);
    const ok = await x.invite();
    x.f.failNext();
    await expect(x.push(ok.id)).rejects.toThrow("stripe down");
    await prisma.proReferral.update({ where: { id: ok.id }, data: { status: "DEFERRED", reason: "stripe_error" } });
    // While PENDING it counts for the date but never for labels or MRR.
    expect((await x.info())?.inviteDays ?? 0).toBe(0);
    const gone = await x.invite();
    x.f.failNext();
    await expect(x.push(gone.id)).rejects.toThrow("stripe down");
    await prisma.proReferral.update({ where: { id: gone.id }, data: { status: "REJECTED", reason: "inactive" } });
    // Not old enough yet: nothing happens.
    expect(await reconcilePendingExtensions(x.f.client as never, new Date())).toMatchObject({ checked: 0 });
    const later = new Date(Date.now() + 2 * 3_600_000);
    expect(await reconcilePendingExtensions(x.f.client as never, later)).toMatchObject({ checked: 2, applied: 1, voided: 1, failed: 0 });
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    const rows = await prisma.subscriptionExtension.findMany({ where: { subscriptionId: x.f.sub.id }, orderBy: { appliedAt: "asc" } });
    expect(rows.map((r) => [r.ref, r.status])).toEqual([[ok.id, "APPLIED"], [gone.id, "VOID"]]);
    expect(await prisma.proReferral.findUniqueOrThrow({ where: { id: ok.id } })).toMatchObject({ status: "REWARDED", reason: "renewal", days: 7 });
    expect((await x.info())?.inviteDays).toBe(7);
    // A canceled subscription: its PENDING row becomes VOID.
    const y = await founder("reconcile-dead", P);
    const r2 = await y.invite();
    y.f.failNext();
    await expect(y.push(r2.id)).rejects.toThrow("stripe down");
    y.f.sub.status = "canceled";
    expect(await reconcilePendingExtensions(y.f.client as never, later)).toMatchObject({ voided: 1 });
  });

  it("R4-M1: Stripe took the invite days, the answer was lost, then it renewed: the retry marks the row APPLIED and adds nothing", async () => {
    const x = await founder("settled", P);
    const ref = await x.invite();
    x.f.failAfterNext();
    await expect(x.push(ref.id)).rejects.toThrow("lost answer");
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    const newEnd = x.f.renew(); // the period that ended already carried the 7 days
    const calls = x.f.calls.length;
    await x.push(ref.id);
    expect(x.f.calls.length).toBe(calls);
    expect(ext.currentEnd(x.f.sub)).toBe(newEnd);
    const row = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: ref.id } } });
    expect([row.status, row.paidEnd.getTime() / 1000]).toEqual(["APPLIED", P]);
  });

  it("R4-M2: the daily pass never rewards an invite held back by the monthly limit, and keeps an earlier rewardedAt", async () => {
    const { reconcilePendingExtensions } = await import("./extension-reconcile");
    const later = new Date(Date.now() + 2 * 3_600_000);
    const x = await founder("limit", P);
    const held = await x.invite();
    x.f.failNext();
    await expect(x.push(held.id)).rejects.toThrow("stripe down");
    await prisma.proReferral.update({ where: { id: held.id }, data: { status: "DEFERRED", reason: "monthly_limit", rewardedAt: null, days: null } });
    const kept = await x.invite();
    const rewardedAt = new Date("2026-12-01T10:00:00Z");
    await prisma.proReferral.update({ where: { id: kept.id }, data: { rewardedAt } });
    x.f.failNext();
    await expect(x.push(kept.id)).rejects.toThrow("stripe down");
    expect(await reconcilePendingExtensions(x.f.client as never, later)).toMatchObject({ checked: 2, applied: 1, voided: 1, failed: 0 });
    expect(await prisma.proReferral.findUniqueOrThrow({ where: { id: held.id } })).toMatchObject({ status: "DEFERRED", reason: "monthly_limit", rewardedAt: null });
    expect((await prisma.proReferral.findUniqueOrThrow({ where: { id: kept.id } })).rewardedAt?.toISOString()).toBe(rewardedAt.toISOString());
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    expect((await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: held.id } } })).status).toBe("VOID");
    // Rewarded later after all (next month): the VOID row counts again, once.
    await x.push(held.id);
    expect(x.f.sub.trial_end).toBe(P + 14 * DAY);
  });
});
