import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/**
 * APP-555 r3 · founder free month and invite days both move Stripe's trial_end. Throwaway local MySQL + a stateful fake Stripe
 * with real idempotency semantics (same key + same body → replay; same key + other body → error):
 *   SOJI_APP555_MYSQL_TEST=1 APP_DB=mysql DATABASE_URL=mysql://root@127.0.0.1:<port>/soji_app555_test vitest run <this file>
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }), headers: async () => new Headers() }));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "dev", sendTransactional: vi.fn(async () => ({ ok: true })) }));

const enabled = process.env.SOJI_APP555_MYSQL_TEST === "1";
const DAY = 86_400;
const BEFORE = new Date("2026-11-29T12:00:00Z");
const run = randomUUID().slice(0, 6);

/** One fake subscription: trial_end moves the period end, metadata merges, idempotency like Stripe. */
function fakeStripe(paidEnd: number) {
  const sub = { id: `sub_${randomUUID().slice(0, 8)}`, status: "active", cancel_at_period_end: false, cancel_at: null as number | null, trial_end: null as number | null, metadata: {} as Record<string, string>, items: { data: [{ current_period_end: paidEnd, price: { recurring: { interval: "month" } } }] } };
  const seen = new Map<string, string>();
  const calls: { key?: string; body: Record<string, unknown>; replay: boolean }[] = [];
  let fail = false;
  const update = async (_id: string, p: Record<string, unknown>, o?: { idempotencyKey?: string }) => {
    if (fail) throw new Error("stripe down");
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
    return structuredClone(sub);
  };
  const client = { subscriptions: { retrieve: async () => structuredClone(sub), update }, coupons: { retrieve: async () => null } };
  return { sub, calls, client, setFail: (v: boolean) => (fail = v) };
}

describe.skipIf(!enabled)("Founder free month × invite days (APP-555 r3)", () => {
  let bonus: typeof import("./founder-bonus");
  let game: typeof import("./gamification/phase2-service");

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/soji_app555_test" || process.env.APP_DB !== "mysql") throw new Error("Use the throwaway local soji_app555_test database");
    bonus = await import("./founder-bonus");
    game = await import("./gamification/phase2-service");
  });
  afterAll(async () => {
    if (!enabled) return;
    await prisma.proReferral.deleteMany({ where: { reason: `r3-${run}` } }).catch(() => {});
    await prisma.proReferral.deleteMany({ where: { inviteeId: { startsWith: `inv-${run}` } } });
    await prisma.proWaitlist.deleteMany({ where: { email: { contains: `-${run}@` } } });
    await prisma.academyLearner.deleteMany({ where: { email: { contains: `-${run}@` } } });
  });

  /** A group-1 founder saved before 30/11 with its account, subscription and first invoice paid on `paidEnd - 1 month`. */
  const founder = async (name: string, paidEnd: number) => {
    const acc = await prisma.academyLearner.create({ data: { email: `r3-${name}-${run}@example.test`, name, src: "app", plan: "ACTIVE" } });
    const row = await prisma.proWaitlist.create({
      data: { email: acc.email, locale: "pt", tokenHash: randomUUID().replace(/-/g, "").padEnd(64, "0"), tokenAt: BEFORE, consentAt: BEFORE, confirmedAt: BEFORE, wave: 1, seat: 2000 + Math.floor(Math.random() * 90_000) },
    });
    const f = fakeStripe(paidEnd);
    f.sub.metadata = { kind: "app", accountId: acc.id, founderSeatId: row.id, group: "1" };
    const inv = { billing_reason: "subscription_create", status_transitions: { paid_at: paidEnd - 30 * DAY }, lines: { data: [{ period: { end: paidEnd } }] } } as unknown as Stripe.Invoice;
    const applyBonus = async () => bonus.applyFounderBonus(inv, (await f.client.subscriptions.retrieve()) as unknown as Stripe.Subscription, f.client as unknown as Stripe, { id: acc.id, email: acc.email });
    const invite = async () =>
      prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `inv-${run}-${randomUUID().slice(0, 8)}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    const push = (refId: string) => game.extendRenewal(f.client as unknown as import("./gamification/phase2-service").StripeSubs, f.sub.id, 7, refId);
    const revoke = async (now: Date) => bonus.revokeFounderBonus((await f.client.subscriptions.retrieve()) as unknown as Stripe.Subscription, f.client as unknown as Stripe, "cancel", now);
    const rowNow = () => prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } });
    return { acc, row, f, applyBonus, invite, push, revoke, rowNow };
  };

  const P = Math.floor(Date.now() / 1000) + 20 * DAY; // paid first month ends in 20 days
  const inMonth1 = new Date((P - 10 * DAY) * 1000);

  it("bonus then invite: the 7 days land after the free month; retries add nothing", async () => {
    const x = await founder("b-then-i", P);
    expect("applied" in (await x.applyBonus())).toBe(true);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P));
    const ref = await x.invite();
    await x.push(ref.id);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P) + 7 * DAY);
    const calls = x.f.calls.length;
    await x.push(ref.id); // retry: the invite id is on the subscription → no call
    expect(await x.applyBonus()).toEqual({ skip: "already" });
    expect(x.f.calls.length).toBe(calls);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P) + 7 * DAY);
  });

  it("invite then bonus: the free month starts after the invite days", async () => {
    const x = await founder("i-then-b", P);
    const ref = await x.invite();
    await x.push(ref.id);
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    expect("applied" in (await x.applyBonus())).toBe(true); // "trialing" after the invite push is fine
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P + 7 * DAY));
    const r = await x.rowNow();
    expect([r.bonusPaidUntil?.getTime(), r.bonusStartsAt?.getTime(), r.bonusEndsAt?.getTime()]).toEqual([P * 1000, (P + 7 * DAY) * 1000, bonus.addMonth(P + 7 * DAY) * 1000]);
  });

  it("bonus + invite, then a month-1 cancel: only the bonus month is removed; a retry changes nothing", async () => {
    const x = await founder("cancel", P);
    await x.applyBonus();
    await x.push((await x.invite()).id);
    x.f.sub.cancel_at_period_end = true;
    expect(await x.revoke(inMonth1)).not.toBeNull();
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    expect(x.f.sub.metadata.founderBonus).toBe("removed");
    expect((await x.rowNow()).bonusRemovedAt).not.toBeNull();
    const calls = x.f.calls.length;
    expect(await x.revoke(inMonth1)).toBeNull();
    expect(x.f.calls.length).toBe(calls);
  });

  it("retries after a Stripe failure: same body and key when nothing moved; invite days added meanwhile are kept", async () => {
    // Bonus fails, an invite lands, the bonus retry starts from the new end (new key) → the invite days are not swallowed.
    const x = await founder("retry-bonus", P);
    x.f.setFail(true);
    await expect(x.applyBonus()).rejects.toThrow("stripe down");
    x.f.setFail(false);
    await x.push((await x.invite()).id);
    expect("applied" in (await x.applyBonus())).toBe(true);
    expect(x.f.sub.trial_end).toBe(bonus.addMonth(P + 7 * DAY));
    // Removal fails once, then is retried: same stored target, same key.
    x.f.sub.cancel_at_period_end = true;
    x.f.setFail(true);
    await expect(x.revoke(inMonth1)).rejects.toThrow("stripe down");
    x.f.setFail(false);
    expect(await x.revoke(inMonth1)).not.toBeNull();
    expect(x.f.sub.trial_end).toBe(P + 7 * DAY);
    // Invite push whose first attempt failed: stored target reused with the same key once Stripe answers.
    const y = await founder("retry-invite", P);
    const ref = await y.invite();
    y.f.setFail(true);
    await expect(y.push(ref.id)).rejects.toThrow("stripe down");
    y.f.setFail(false);
    await y.push(ref.id);
    expect(y.f.sub.trial_end).toBe(P + 7 * DAY);
    expect(y.f.calls.at(-1)?.key).toBe(`invite-renewal-${ref.id}`);
  });

  it("admin phase and MRR inputs follow the data: free month, invite days, removed", async () => {
    const x = await founder("labels", P);
    await x.applyBonus();
    await x.push((await x.invite()).id);
    await prisma.proReferral.updateMany({ where: { accountId: x.acc.id }, data: { renewalTargetAt: new Date((bonus.addMonth(P) + 7 * DAY) * 1000) } });
    const info = (await bonus.extensionInfoFor([{ id: x.acc.id, email: x.acc.email }])).get(x.acc.id)!;
    expect(info.inviteDays).toBe(7);
    const periodEnd = new Date((bonus.addMonth(P) + 7 * DAY) * 1000);
    expect(bonus.billingPhase({ status: "trialing", periodEnd, now: inMonth1, ...info })).toBe("paid");
    expect(bonus.billingPhase({ status: "trialing", periodEnd, now: new Date((P + 5 * DAY) * 1000), ...info })).toBe("free");
    expect(bonus.billingPhase({ status: "trialing", periodEnd, now: new Date((bonus.addMonth(P) + 2 * DAY) * 1000), ...info })).toBe("invite");
  });
});
