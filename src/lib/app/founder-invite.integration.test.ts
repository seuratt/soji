import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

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
  const sub = { id: `sub_${randomUUID().slice(0, 8)}`, status: "active", cancel_at_period_end: false, cancel_at: null as number | null, trial_end: null as number | null, metadata: {} as Record<string, string>, items: { data: [{ current_period_end: paidEnd, price: { recurring: { interval: "month" } } }] } };
  const seen = new Map<string, string>();
  const calls: { key?: string; body: Record<string, unknown>; replay: boolean }[] = [];
  let fail = 0;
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
      }
      if (typeof p.cancel_at === "number") sub.cancel_at = p.cancel_at;
      if (p.metadata) Object.assign(sub.metadata, p.metadata);
    }
    await pause();
    return structuredClone(sub);
  };
  const retrieve = async () => {
    await pause();
    return structuredClone(sub);
  };
  const client = { subscriptions: { retrieve, update }, coupons: { retrieve: async () => null } };
  return { sub, calls, client, failNext: (n = 1) => (fail = n) };
}

describe.skipIf(!enabled)("Founder free month × invite days (APP-555 r3)", () => {
  let bonus: typeof import("./founder-bonus");
  let game: typeof import("./gamification/phase2-service");
  let ext: typeof import("./subscription-extensions");

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/soji_app555_test" || process.env.APP_DB !== "mysql") throw new Error("Use the throwaway local soji_app555_test database");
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
    expect(await prisma.subscriptionExtension.count({ where: { subscriptionId: x.f.sub.id } })).toBe(0); // rolled back
    await x.push((await x.invite()).id);
    expect("applied" in (await x.applyBonus())).toBe(true);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P + 7 * DAY));
    // Someone outside the ledger moves the date back (e.g. a lost write): the next change repairs it to the derived date.
    x.f.sub.trial_end = P + 7 * DAY;
    x.f.sub.items.data[0].current_period_end = P + 7 * DAY;
    await x.push((await x.invite()).id);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P + 7 * DAY) + 7 * DAY);
    // Removal fails once, then is retried: the ledger is rolled back, the retry applies it once.
    x.f.sub.cancel_at_period_end = true;
    x.f.failNext();
    await expect(x.revoke(inMonth1)).rejects.toThrow("stripe down");
    expect(await x.revoke(inMonth1)).not.toBeNull();
    expect(x.f.sub.trial_end).toBe(P + 14 * DAY);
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
});
