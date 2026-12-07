import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { inviteCodeFromMetadata, inviteDeviceFromMetadata, pendingInviteMetadata } from "@/lib/app/gamification/invite-cookie";

/**
 * Invites (spec ESPECIFICACAO_CONVITES_2026-12-07) on the real backends with a fake Stripe client (no network):
 * the switch off changes nothing; sign-up attribution (code, cookie, same friend twice, own code); the reward on the friend's
 * first paid invoice through the real webhook handler (billing-sync.handleAppInvoice, inside recordPostgresStripeEvent on
 * PostgreSQL), idempotent on replays and later invoices; same device; the 4th paying friend in a month waits and counts the
 * next month; months kept until the inviter pays, then put on their renewal through the extension ledger; refunds and
 * disputes within 14 days void an unused month (also one already on the renewal but not started), not after 14 days; the
 * page never shows the friend's name or e-mail.
 * Run (MySQL):    SOJI_APPS_MYSQL_TEST=1 vitest run src/lib/app/invites/invites.integration.test.ts
 * Run (Postgres): scripts/test-integration.sh (pg_dual soji_pg_apps), i.e. APP_DB=supabase SOJI_TEST_APP_DB=supabase too.
 */
const cfg = vi.hoisted(() => ({ appInvites: true, billingEnabled: true }));
const jar = vi.hoisted(() => ({ ref: null as string | null, deleted: [] as string[] }));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({
  headers: async () => new Map([["x-app-path", "/pt/app"]]),
  cookies: async () => ({ get: (n: string) => (n === "soji_ref" && jar.ref ? { value: jar.ref } : undefined), delete: (n: string) => void jar.deleted.push(n) }),
}));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "dev", sendTransactional: vi.fn(async () => ({ ok: true, provider: "dev", id: "local" })) }));
vi.mock("@/lib/app/settings", async (orig) => {
  const real = await orig<typeof import("@/lib/app/settings")>();
  return { ...real, getAppSettings: async () => ({ ...real.parseAppSettings(() => undefined), enabled: true, appInvites: cfg.appInvites, billingEnabled: cfg.billingEnabled }) };
});

// ── Fake Stripe: subscriptions (trial_end pushes with idempotency), invoices and invoice payments ─────────────────────
const subs = new Map<string, Stripe.Subscription & { trial_end: number | null }>();
const invoicesByPi = new Map<string, Stripe.Invoice>();
const seenKeys = new Map<string, string>();
/** One-shot hook run inside the next subscriptions.update (round 3: a refund landing while a month is being applied). */
const onUpdate: { next: null | (() => Promise<unknown>) } = { next: null };
/** Fixture card fingerprints by payment intent (never a real card). */
const cardOf = new Map<string, string>();
/** Payment intents whose charge is already disputed when invoice.paid arrives (QA F1: test card ...0259). */
const disputedPis = new Set<string>();
const fake = {
  subscriptions: {
    retrieve: vi.fn(async (id: string) => {
      const s = subs.get(id);
      if (!s) throw Object.assign(new Error("No such subscription"), { statusCode: 404 });
      return structuredClone(s);
    }),
    update: vi.fn(async (id: string, p: { trial_end?: number; cancel_at?: number; metadata?: Record<string, string> }, o?: { idempotencyKey?: string }) => {
      const body = JSON.stringify(p);
      if (o?.idempotencyKey) {
        const prev = seenKeys.get(o.idempotencyKey);
        if (prev && prev !== body) throw Object.assign(new Error("idempotency"), { type: "StripeIdempotencyError" });
        if (prev) return structuredClone(subs.get(id)!);
        seenKeys.set(o.idempotencyKey, body);
      }
      if (onUpdate.next) {
        const f = onUpdate.next;
        onUpdate.next = null;
        await f();
      }
      const s = subs.get(id)!;
      if (p.trial_end) s.trial_end = p.trial_end;
      if (p.cancel_at) (s as { cancel_at: number | null }).cancel_at = p.cancel_at;
      if (p.metadata) s.metadata = { ...s.metadata, ...p.metadata };
      return structuredClone(s);
    }),
  },
  // By payment intent (refunds, disputes) or by invoice (round 2: the card behind a paid invoice, from fixtures only).
  invoicePayments: {
    list: vi.fn(async (q: { payment?: { payment_intent: string }; invoice?: string }) => {
      if (q.invoice) {
        const pi = [...invoicesByPi.entries()].find(([, i]) => i.id === q.invoice)?.[0];
        return { data: pi && cardOf.has(pi) ? [{ status: "paid", payment: { type: "payment_intent", payment_intent: pi } }] : [] };
      }
      const pi = q.payment!.payment_intent;
      return { data: invoicesByPi.has(pi) ? [{ invoice: invoicesByPi.get(pi) }] : [] };
    }),
  },
  paymentIntents: {
    retrieve: vi.fn(async (id: string) => ({
      id, payment_method: { id: `pm_${id}`, card: { fingerprint: cardOf.get(id) } },
      latest_charge: { id: `ch_${id}`, amount_refunded: 0, refunded: false, disputed: disputedPis.has(id) },
    })),
  },
  paymentMethods: { retrieve: vi.fn() },
  charges: { retrieve: vi.fn() },
  invoices: { retrieve: vi.fn(async (id: string) => [...invoicesByPi.values()].find((i) => i.id === id)) },
};
vi.mock("@/lib/app/stripe-app", async (orig) => ({ ...(await orig<typeof import("@/lib/app/stripe-app")>()), getAppStripe: () => fake }));

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const DAY = 86_400;
const TAG = `inv${randomUUID().slice(0, 6)}`;
const T = Math.floor(Date.now() / 1000);

describe.skipIf(!run)(`Invites (${testAppDb()})`, () => {
  const ids: string[] = [];
  let svc: typeof import("./service");
  let sync: typeof import("@/lib/app/billing-sync");
  let db: typeof import("@/lib/app/db");
  let bonus: typeof import("@/lib/app/founder-bonus");

  const mk = async (name: string, extra: Record<string, unknown> = {}) => {
    const a = await prisma.academyLearner.create({ data: { email: `${TAG}-${name}@example.test`, name: `Real Name ${name}`, timezone: "Europe/Lisbon", emailVerifiedAt: new Date(), src: "app", ...extra } });
    ids.push(a.id);
    return a;
  };
  const subscribe = (accountId: string, periodEnd = T + 30 * DAY, customer?: string) => {
    const sub = {
      id: `sub_${TAG}_${accountId.slice(-6)}`, object: "subscription", status: "active", cancel_at_period_end: false, cancel_at: null, canceled_at: null, trial_end: null,
      customer: customer ?? `cus_${TAG}_${accountId.slice(-6)}`, metadata: { kind: "app", accountId },
      items: { data: [{ current_period_start: T, current_period_end: periodEnd, price: { id: "price_month", unit_amount: 1900, currency: "eur", recurring: { interval: "month", interval_count: 1 }, product: "prod_test" } }] },
    } as unknown as Stripe.Subscription & { trial_end: number | null };
    subs.set(sub.id, sub);
    return sub;
  };
  /** One paid invoice through the real webhook handler (inside the App transaction on PostgreSQL), like Stripe would send it. */
  const pay = async (sub: Stripe.Subscription, o: { amount?: number; reason?: string; paidAt?: number; card?: string; disputed?: boolean } = {}) => {
    const id = `in_${TAG}_${randomUUID().slice(0, 8)}`;
    const pi = `pi_${id}`;
    if (o.card) cardOf.set(pi, o.card);
    if (o.disputed) disputedPis.add(pi);
    const inv = {
      id, status: "paid", amount_paid: o.amount ?? 1900, amount_due: o.amount ?? 1900, currency: "eur", created: o.paidAt ?? T, attempt_count: 1,
      billing_reason: o.reason ?? "subscription_create", customer: sub.customer, parent: { subscription_details: { subscription: sub.id } },
      status_transitions: { paid_at: o.paidAt ?? T }, lines: { data: [{ period: { end: T + 30 * DAY } }] },
    } as unknown as Stripe.Invoice;
    invoicesByPi.set(pi, inv);
    await deliver(`evt_${id}`, "invoice.paid", () => sync.handleAppInvoice(inv, true, new Date((o.paidAt ?? T) * 1000)));
    return { inv, pi };
  };
  const deliver = async (eventId: string, type: string, work: () => Promise<unknown>) => {
    if (db.usingAppPostgres()) return db.recordPostgresStripeEvent({ id: eventId, type }, async () => { await work(); });
    await work();
    return "applied";
  };
  const refOf = (inviteeId: string) => prisma.proReferral.findUniqueOrThrow({ where: { inviteeId } });
  const events = (accountId: string, type: string) => prisma.subEvent.findMany({ where: { accountId, type } });

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    vi.stubEnv("AUTH_SECRET", process.env.AUTH_SECRET || "local-integration-only");
    assertLocalTestBackends();
    svc = await import("./service");
    sync = await import("@/lib/app/billing-sync");
    db = await import("@/lib/app/db");
    bonus = await import("@/lib/app/founder-bonus");
  });
  afterAll(async () => {
    await prisma.subscriptionExtension.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proReferral.deleteMany({ where: { OR: [{ accountId: { in: ids } }, { inviteeId: { in: ids } }] } });
    for (const t of ["proReferralCode", "subEvent", "billingState", "appNotification"] as const) await (prisma[t] as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({ where: { accountId: { in: ids } } }).catch(() => undefined);
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    vi.unstubAllEnvs();
  });

  it("switch off: no attribution, no reward, no page — nothing changes for anyone", async () => {
    cfg.appInvites = false;
    const inviter = await mk("off-inviter");
    expect(await svc.invitePage(inviter.id)).toBeNull();
    expect(await svc.invitesModeNow()).toBe("off");
    // A code made earlier (e.g. while it was on) is ignored at sign-up.
    const code = Array.from({ length: 8 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    await prisma.proReferralCode.create({ data: { accountId: inviter.id, code } });
    const friend = await mk("off-friend");
    expect(await svc.recordReferralSignup(friend.id, code, { ip: "10.9.0.1", device: "dev-off-friend-1" })).toBe(false);
    expect(await prisma.proReferral.count({ where: { inviteeId: friend.id } })).toBe(0);
    // Even with a row (from before), a payment with the switch off gives nothing.
    await prisma.proReferral.create({ data: { accountId: inviter.id, inviteeId: friend.id, status: "PENDING" } });
    await pay(subscribe(friend.id));
    expect(await refOf(friend.id)).toMatchObject({ status: "PENDING", paidAt: null, months: null });
    expect(await events(inviter.id, "INVITE_EARNED")).toHaveLength(0);
    // On with billing off: the page exists (launch message), still no link, no attribution.
    cfg.appInvites = true;
    cfg.billingEnabled = false;
    expect(await svc.invitePage(inviter.id)).toMatchObject({ mode: "launch", code: null });
    expect(await svc.recordReferralSignup((await mk("off-friend2")).id, code, { ip: "10.9.0.2", device: null })).toBe(false);
    cfg.billingEnabled = true;
    // Supabase Auth path (device hash from the pending metadata) with the switch off: still no linking.
    cfg.appInvites = false;
    const supa = await mk("off-friend-supa");
    const meta = pendingInviteMetadata(code, svc.signupDeviceHash("dev-off-friend-supa"));
    expect(await svc.recordReferralSignup(supa.id, inviteCodeFromMetadata(meta), { ip: "10.9.0.3", device: null, deviceHash: inviteDeviceFromMetadata(meta) })).toBe(false);
    expect(await prisma.proReferral.count({ where: { inviteeId: supa.id } })).toBe(0);
    cfg.appInvites = true;
  });

  it("Supabase Auth sign-up (invite device fix): the form's device hash travels in the pending metadata, is stored like the legacy path, and same network + same device never counts", async () => {
    const inviter = await mk("supa-inviter");
    const code = await svc.ensureInviteCode(inviter.id, { ip: "10.40.0.1", device: "device-supa-inviter-1" });
    const inviterDevice = svc.signalHash("device", "device-supa-inviter-1");
    // What appSignup puts in the Supabase metadata, then what the callback reads after the e-mail is confirmed (any browser).
    const signup = (dev: string | null) => pendingInviteMetadata(code, svc.signupDeviceHash(dev));
    const confirm = (id: string, meta: object, ip: string) => svc.recordReferralSignup(id, inviteCodeFromMetadata(meta), { ip, device: null, deviceHash: inviteDeviceFromMetadata(meta) });

    // The repro: the friend's row now has a device hash, equal to the hash the legacy form path would store.
    const f = await mk("supa-friend");
    const meta = signup("device-supa-friend-1");
    expect(JSON.stringify(meta)).not.toContain("device-supa-friend-1");
    expect(await confirm(f.id, meta, "10.40.1.1")).toBe(true);
    const legacy = await mk("supa-legacy");
    await svc.recordReferralSignup(legacy.id, code, { ip: "10.40.1.2", device: "device-supa-friend-1" });
    const row = await refOf(f.id);
    expect(row.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.deviceHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.deviceHash).toBe((await refOf(legacy.id)).deviceHash);

    // Same network AND same device as the inviter, signed up through Supabase Auth → rejected on the first payment.
    const same = await mk("supa-same");
    expect(await confirm(same.id, signup("device-supa-inviter-1"), "10.40.0.1")).toBe(true);
    expect((await refOf(same.id)).deviceHash).toBe(inviterDevice);
    await pay(subscribe(same.id));
    expect(await refOf(same.id)).toMatchObject({ status: "REJECTED", reason: "same_person" });
    // Same network, different device → counts (round 3 rule unchanged).
    const sameIp = await mk("supa-same-ip");
    expect(await confirm(sameIp.id, signup("device-supa-other-9"), "10.40.0.1")).toBe(true);
    await pay(subscribe(sameIp.id));
    expect((await refOf(sameIp.id)).status).toBe("REWARDED");
    // No device id in the form (or social sign-up): attributed with the network only, as before.
    const noDev = await mk("supa-nodev");
    expect(await confirm(noDev.id, signup(null), "10.40.2.2")).toBe(true);
    expect((await refOf(noDev.id)).deviceHash).toBeNull();
  });

  it("live: attribution, reward on the first paid invoice (kept: inviter not paying), replay-safe, same friend twice, own code, same device, monthly limit, refund, dispute, then applied on the inviter's renewal", async () => {
    const inviter = await mk("inviter");
    const code = await svc.ensureInviteCode(inviter.id, { ip: "10.0.0.1", device: "device-inviter-1111" });
    expect(await svc.ensureInviteCode(inviter.id, { ip: "10.0.0.9", device: null })).toBe(code);
    // Own code never; via the landing cookie works; a second code for the same friend is ignored (first wins).
    expect(await svc.recordReferralSignup(inviter.id, code, { ip: "10.0.0.1", device: null })).toBe(false);
    const f1 = await mk("f1");
    jar.ref = code;
    expect(await svc.recordReferralSignup(f1.id, await svc.inviteCodeFromCookie(), { ip: "10.1.1.1", device: "device-f1-aaaa" })).toBe(true);
    jar.ref = null;
    const other = await mk("other");
    const otherCode = await svc.ensureInviteCode(other.id, { ip: "10.5.5.5", device: null });
    await svc.recordReferralSignup(f1.id, otherCode, { ip: "10.1.1.1", device: null });
    expect(await prisma.proReferral.count({ where: { inviteeId: f1.id } })).toBe(1);
    expect((await refOf(f1.id)).accountId).toBe(inviter.id);

    // A 0 € invoice is not paying; the first invoice with money is.
    const s1 = subscribe(f1.id);
    await pay(s1, { amount: 0 });
    expect((await refOf(f1.id)).status).toBe("PENDING");
    const first = await pay(s1, { reason: "subscription_cycle" });
    expect(await refOf(f1.id)).toMatchObject({ status: "REWARDED", months: 1, appliedAt: null, invoiceRef: first.inv.id });
    expect(await events(inviter.id, "INVITE_EARNED")).toHaveLength(1);
    // Replays of the same event and later invoices never pay twice.
    expect(await deliver(`evt_${first.inv.id}`, "invoice.paid", () => sync.handleAppInvoice(first.inv, true, new Date(T * 1000)))).toBe(db.usingAppPostgres() ? "duplicate" : "applied");
    await pay(s1, { reason: "subscription_cycle" });
    expect(await events(inviter.id, "INVITE_EARNED")).toHaveLength(1);
    // Same network AND same device as the inviter → never counts (round 3: both together).
    const same = await mk("same");
    await svc.recordReferralSignup(same.id, code, { ip: "10.0.0.1", device: "device-inviter-1111" });
    await pay(subscribe(same.id));
    expect(await refOf(same.id)).toMatchObject({ status: "REJECTED", reason: "same_person" });

    // Friends 2 and 3 → rewarded (3 this month); friend 4 → waits for a month with room.
    const fr: { id: string; pi: string; inv: Stripe.Invoice }[] = [];
    for (const n of [2, 3, 4]) {
      const f = await mk(`f${n}`);
      await svc.recordReferralSignup(f.id, code, { ip: `10.3.3.${n}`, device: `device-f${n}-bbbb` });
      const p = await pay(subscribe(f.id));
      fr.push({ id: f.id, pi: p.pi, inv: p.inv });
    }
    expect((await refOf(fr[0]!.id)).status).toBe("REWARDED");
    expect((await refOf(fr[1]!.id)).status).toBe("REWARDED");
    expect(await refOf(fr[2]!.id)).toMatchObject({ status: "DEFERRED", reason: "monthly_limit" });
    let page = (await svc.invitePage(inviter.id))!;
    expect(page).toMatchObject({ mode: "live", code, rewardedThisMonth: 3, limit: 3, paying: false, months: { earned: 3, applied: 0, kept: 3 } });
    // Privacy: only states and sign-up days, never the friends' names, e-mails or ids.
    const json = JSON.stringify(page);
    for (const f of [f1, same]) for (const s of [f.email, f.name, f.id]) expect(json).not.toContain(s);
    expect(page.rows.map((r) => r.state).sort()).toEqual(["not_counted", "paid", "rewarded", "rewarded", "rewarded"]);

    // Refund of friend 2's first invoice within 14 days: the kept month is voided.
    const refund = await bonus.appRefundWork(fr[0]!.pi, fake as never, new Date((T + 3 * DAY) * 1000));
    await deliver(`evt_refund_${TAG}`, "charge.refunded", refund!);
    expect(await refOf(fr[0]!.id)).toMatchObject({ status: "REJECTED", reason: "refunded" });
    expect(await events(inviter.id, "INVITE_VOIDED")).toHaveLength(1);
    // The deferred friend 4 is decided again by the daily job: now there is room (2 this month).
    expect(await svc.processInvites(new Date(), { stripe: fake as never })).toMatchObject({ rewarded: 1 });
    expect((await refOf(fr[2]!.id)).status).toBe("REWARDED");

    // The inviter starts paying: their first invoice puts the 3 kept months on the renewal (ledger, after the commit).
    const end = T + 30 * DAY;
    const own = subscribe(inviter.id, end);
    await pay(own);
    const applied = await prisma.proReferral.findMany({ where: { accountId: inviter.id, status: "REWARDED" } });
    expect(applied).toHaveLength(3);
    expect(applied.every((r) => r.appliedAt)).toBe(true);
    const ledger = await prisma.subscriptionExtension.findMany({ where: { subscriptionId: own.id, kind: "INVITE" } });
    expect(ledger).toHaveLength(3);
    expect(ledger.every((l) => l.status === "APPLIED")).toBe(true);
    let target = end;
    for (let i = 0; i < 3; i++) target = bonus.addMonth(target);
    expect(subs.get(own.id)!.trial_end).toBe(target);
    expect(await events(inviter.id, "INVITE_APPLIED")).toHaveLength(3);
    // Again (webhook retry or the daily job): nothing more is sent.
    const calls = fake.subscriptions.update.mock.calls.length;
    expect(await svc.applyInviteMonths(inviter.id, fake as never)).toBe(0);
    expect(fake.subscriptions.update.mock.calls.length).toBe(calls);

    // Dispute of friend 3's first invoice within 14 days: its month is on the renewal but not started → removed.
    const dispute = await bonus.appDisputeWork(fr[1]!.pi, fake as never, new Date((T + 5 * DAY) * 1000));
    await deliver(`evt_dispute_${TAG}`, "charge.dispute.created", dispute!);
    expect(await refOf(fr[1]!.id)).toMatchObject({ status: "REJECTED", reason: "disputed" });
    const removed = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: (await refOf(fr[1]!.id)).id } } });
    expect(removed.removedAt).not.toBeNull();
    expect(subs.get(own.id)!.trial_end).toBeLessThan(target);
    page = (await svc.invitePage(inviter.id))!;
    expect(page.months).toEqual({ earned: 2, applied: 2, kept: 0 });
    expect(page.paying).toBe(true);

    // A refund after 14 days keeps the month (recorded for the admin).
    const late = await bonus.appRefundWork(first.pi, fake as never, new Date((T + 15 * DAY) * 1000));
    await deliver(`evt_late_${TAG}`, "charge.refunded", late!);
    expect((await refOf(f1.id)).status).toBe("REWARDED");
    expect(await events(inviter.id, "INVITE_KEPT")).toHaveLength(1);
  });

  it("round 2: the same card or Stripe customer as the inviter or another paying friend never counts (delete-and-resign too); any refund, partial included, voids", async () => {
    const inviter = await mk("r2-inviter");
    const code = await svc.ensureInviteCode(inviter.id, { ip: "10.20.0.1", device: "device-r2-inviter" });
    // The inviter pays with their card: its fingerprint is kept hashed on their PAID row.
    const own = subscribe(inviter.id);
    await pay(own, { card: "fp_fixture_inviter" });
    const paidRow = (await events(inviter.id, "PAID"))[0]!;
    const meta = paidRow.meta as { card?: string; customer?: string };
    expect(meta.card).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(paidRow.meta)).not.toContain("fp_fixture");
    const friend = async (name: string, o: { card?: string; customer?: string } = {}) => {
      const f = await mk(name);
      await svc.recordReferralSignup(f.id, code, { ip: `10.21.0.${ids.length}`, device: `device-r2-${name}` });
      const p = await pay(subscribe(f.id, T + 30 * DAY, o.customer), { card: o.card });
      return { f, ...p };
    };
    // Same card as the inviter.
    const a = await friend("r2-a", { card: "fp_fixture_inviter" });
    expect(await refOf(a.f.id)).toMatchObject({ status: "REJECTED", reason: "same_payment" });
    // Same Stripe customer as the inviter (the webhook would file that invoice under the customer's account, so the friend's
    // payment is handed to the service directly, with the signals read from the invoice).
    const c = await mk("r2-c");
    await svc.recordReferralSignup(c.id, code, { ip: "10.21.9.9", device: "device-r2-c" });
    const cInv = { id: `in_${TAG}_r2c`, customer: own.customer, amount_paid: 1900 } as unknown as Stripe.Invoice;
    const cPay = await svc.invoicePaymentSignals(cInv, fake as never);
    expect(await svc.inviteInvoicePaid(c.id, { id: cInv.id, amountPaid: 1900, paidAt: new Date(T * 1000), payment: cPay }, null)).toBe("same_payment");
    expect(await refOf(c.id)).toMatchObject({ status: "REJECTED", reason: "same_payment" });
    // Own card → counts; only hashes are stored.
    const b = await friend("r2-b", { card: "fp_fixture_b" });
    const rb = await refOf(b.f.id);
    expect(rb).toMatchObject({ status: "REWARDED", months: 1 });
    expect(rb.cardHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rb.customerHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rb)).not.toContain("fp_fixture");
    // B deletes the account and signs up again with the same card (new account, new Stripe customer) → does not count.
    await prisma.academyLearner.update({ where: { id: b.f.id }, data: { deletedAt: new Date() } });
    const again = await friend("r2-b-again", { card: "fp_fixture_b" });
    expect(await refOf(again.f.id)).toMatchObject({ status: "REJECTED", reason: "same_payment" });
    // A payment whose card cannot be read is decided on the other signals (customer here): counts.
    const n = await friend("r2-nocard");
    expect((await refOf(n.f.id)).status).toBe("REWARDED");
    expect((await refOf(n.f.id)).cardHash).toBeNull();
    // Partial refund within 14 days → voids; the founder free month is not touched by a partial refund.
    const updates = fake.subscriptions.update.mock.calls.length;
    const partial = await bonus.appRefundWork(n.pi, fake as never, new Date((T + 2 * DAY) * 1000), false);
    await deliver(`evt_partial_${TAG}`, "charge.refunded", partial!);
    expect(await refOf(n.f.id)).toMatchObject({ status: "REJECTED", reason: "refunded" });
    expect(fake.subscriptions.update.mock.calls.slice(updates).some((call) => JSON.stringify(call).includes("founderBonusRemoved"))).toBe(false);
    // The page shows the reason, never hashes.
    const page = (await svc.invitePage(inviter.id))!;
    const json = JSON.stringify(page);
    expect(json).not.toContain(rb.cardHash!);
    expect(page.rows.filter((r) => r.state === "not_counted" && "reason" in r && r.reason === "same_payment")).toHaveLength(3);
    // QA F1: the dispute was processed before invoice.paid (charge already disputed) → never rewarded.
    const voided = (await events(inviter.id, "INVITE_VOIDED")).length;
    const d = await mk("r2-dispute-first-2");
    await svc.recordReferralSignup(d.id, code, { ip: "10.21.8.8", device: "device-r2-dispute" });
    await pay(subscribe(d.id), { card: "fp_fixture_dispute2", disputed: true });
    expect(await refOf(d.id)).toMatchObject({ status: "REJECTED", reason: "disputed", months: null });
    expect(await events(inviter.id, "INVITE_VOIDED")).toHaveLength(voided + 1);
  });

  it("round 3: same IP alone counts, same IP + device doesn't; +tag/dots Gmail aliases of the inviter or a paying friend don't; legacy rows take no slot; a scheduled cancel gets the month; a month voided while applied comes back off; a deleted inviter's friend doesn't count", async () => {
    const inviter = await mk("r3-inviter", { email: `${TAG}.ana@gmail.com` });
    const code = await svc.ensureInviteCode(inviter.id, { ip: "10.30.0.1", device: "device-r3-inviter" });
    // QA L3: three older 7-day rows rewarded this month take no monthly slot.
    for (let i = 0; i < 3; i++) {
      const l = await mk(`r3-legacy${i}`);
      await prisma.proReferral.create({ data: { accountId: inviter.id, inviteeId: l.id, status: "REWARDED", days: 7, rewardedAt: new Date(T * 1000) } });
    }
    const join = async (name: string, o: { email?: string; ip?: string; device?: string } = {}) => {
      const f = await mk(name, o.email ? { email: o.email } : {});
      await svc.recordReferralSignup(f.id, code, { ip: o.ip ?? `10.31.0.${ids.length}`, device: o.device ?? `device-r3-${name}` });
      return f;
    };
    // QA M1: the inviter's own Gmail mailbox, written with capitals, a +tag and googlemail.com.
    const alias = await join("r3-alias", { email: `${TAG.toUpperCase()}ana+soji@googlemail.com` });
    await pay(subscribe(alias.id), { card: "fp_r3_alias" });
    expect(await refOf(alias.id)).toMatchObject({ status: "REJECTED", reason: "same_person" });
    expect((await refOf(alias.id)).emailHash).toMatch(/^[0-9a-f]{64}$/);
    // QA L6: same network as the inviter, another device (a colleague) → counts.
    const colleague = await join("r3-colleague", { email: `${TAG}bob@gmail.com`, ip: "10.30.0.1" });
    await pay(subscribe(colleague.id), { card: "fp_r3_bob" });
    expect((await refOf(colleague.id)).status).toBe("REWARDED");
    // Same network AND same device → same person.
    const twin = await join("r3-twin", { ip: "10.30.0.1", device: "device-r3-inviter" });
    await pay(subscribe(twin.id), { card: "fp_r3_twin" });
    expect(await refOf(twin.id)).toMatchObject({ status: "REJECTED", reason: "same_person" });
    // QA M1: a paying friend's mailbox with dots and a +tag → same person.
    const bob2 = await join("r3-bob2", { email: `${TAG}.b.o.b+2@gmail.com` });
    await pay(subscribe(bob2.id), { card: "fp_r3_bob2" });
    expect(await refOf(bob2.id)).toMatchObject({ status: "REJECTED", reason: "same_person" });

    // Pedro (L2): the inviter pays with a scheduled cancel → the kept month is applied, moving the end 1 month later.
    const end = T + 30 * DAY;
    const own = subscribe(inviter.id, end);
    Object.assign(own, { cancel_at_period_end: true, cancel_at: end });
    await pay(own, { card: "fp_r3_inviter" });
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: inviter.id } })).plan).toBe("CANCELED_UNTIL_END");
    expect((await refOf(colleague.id)).appliedAt).not.toBeNull();
    const ledger = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: (await refOf(colleague.id)).id } } });
    expect(ledger.status).toBe("APPLIED");
    expect((subs.get(own.id) as { cancel_at: number | null }).cancel_at).toBe(bonus.addMonth(end));
    const page = (await svc.invitePage(inviter.id))!;
    expect(page).toMatchObject({ paying: true, cancelling: true, rewardedThisMonth: 1 });

    // QA L4: a refund voids the row while its month is being put on Stripe → the month is taken back off.
    const race = await join("r3-race");
    onUpdate.next = () => prisma.proReferral.updateMany({ where: { inviteeId: race.id }, data: { status: "REJECTED", reason: "refunded", voidedAt: new Date() } });
    await pay(subscribe(race.id), { card: "fp_r3_race" });
    const raced = await refOf(race.id);
    expect(raced).toMatchObject({ status: "REJECTED", appliedAt: null });
    const raceLedger = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "INVITE", ref: raced.id } } });
    expect(raceLedger.removedAt).not.toBeNull();
    expect((subs.get(own.id) as { cancel_at: number | null }).cancel_at).toBe(bonus.addMonth(end));

    // QA L7: the inviter deletes their account; a friend paying afterwards does not count.
    const orphan = await join("r3-orphan");
    await prisma.academyLearner.update({ where: { id: inviter.id }, data: { deletedAt: new Date() } });
    await pay(subscribe(orphan.id), { card: "fp_r3_orphan" });
    expect(await refOf(orphan.id)).toMatchObject({ status: "REJECTED", reason: "deleted" });
  });
});
