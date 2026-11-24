import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MailMessage } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";

/**
 * APP-138 · Stripe projection on both backends with a fake Stripe client (scripts/test-integration.sh runs it twice).
 * Covers yearly/monthly, out-of-order and repeated events, failure → retry → recovery, zero invoices, an unreachable
 * Stripe and the reconciliation report.
 */
const sent: MailMessage[] = [];
const stripeSubs = new Map<string, Stripe.Subscription>();
let failRetrieve = false;
const fakeStripe = {
  subscriptions: {
    retrieve: vi.fn(async (id: string) => {
      if (failRetrieve) throw new Error("Stripe unreachable");
      const sub = stripeSubs.get(id);
      if (!sub) throw new Error("No such subscription");
      return sub;
    }),
    list: vi.fn(() => ({ async *[Symbol.asyncIterator]() { for (const s of stripeSubs.values()) yield s; } })),
  },
};
vi.mock("./stripe-app", async (original) => ({ ...(await original<typeof import("./stripe-app")>()), getAppStripe: () => fakeStripe }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (m: MailMessage) => { sent.push(m); return { ok: true, provider: "dev", id: "local" }; }),
}));
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));

const postgres = process.env.APP_DB === "supabase";
const T = Math.floor(Date.now() / 1000);

describe.skipIf(process.env.SOJI_APP138_TEST !== "1")(`APP-138 Stripe projection (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  let m: {
    db: typeof import("./db"); sync: typeof import("./billing-sync"); reconcile: typeof import("./billing-reconcile");
  };
  const db = () => m.db.appDb();
  const subscription = (accountId: string, o: Partial<Stripe.Subscription> & { interval?: "month" | "year"; amount?: number } = {}) => {
    const { interval = "month", amount = 1900, ...rest } = o;
    const sub = {
      id: `sub_${run}_${accountId.slice(-6)}`, object: "subscription", status: "active", cancel_at_period_end: false, canceled_at: null,
      customer: `cus_${run}_${accountId.slice(-6)}`, metadata: { kind: "app", accountId },
      items: { data: [{ current_period_start: T, current_period_end: T + (interval === "year" ? 365 : 30) * 86_400,
        price: { id: `price_${interval}`, unit_amount: amount, currency: "eur", recurring: { interval, interval_count: 1 }, product: "prod_test" } }] },
      ...rest,
    } as unknown as Stripe.Subscription;
    stripeSubs.set(sub.id, sub);
    return sub;
  };
  const invoice = (sub: Stripe.Subscription, o: Partial<Stripe.Invoice> = {}) => ({
    id: `in_${run}_${randomUUID().slice(0, 6)}`, status: "paid", amount_paid: 1900, amount_due: 1900, currency: "eur", created: T,
    attempt_count: 1, next_payment_attempt: null, billing_reason: "subscription_cycle", customer: sub.customer,
    parent: { subscription_details: { subscription: sub.id } }, ...o,
  }) as unknown as Stripe.Invoice;
  const account = (name: string) => db().academyLearner.create({
    data: { email: `app138-${name}-${run}@example.test`, name, emailVerifiedAt: new Date(), src: "app" }, select: { id: true },
  });
  const state = (accountId: string) => db().billingState.findUnique({ where: { accountId } });
  const plan = async (id: string) => (await db().academyLearner.findUniqueOrThrow({ where: { id } })).plan;
  const at = (seconds: number) => new Date((T + seconds) * 1000);

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app138_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app138_test database in MySQL mode");
    }
    vi.stubEnv("STRIPE_APP_PRODUCT", "prod_test");
    m = { db: await import("./db"), sync: await import("./billing-sync"), reconcile: await import("./billing-reconcile") };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
  });

  beforeEach(() => { failRetrieve = false; sent.length = 0; });

  afterAll(async () => {
    if (!m) return;
    const ids = (await db().academyLearner.findMany({ where: { email: { contains: run } }, select: { id: true } })).map((a) => a.id);
    await db().billingState.deleteMany({ where: { accountId: { in: ids } } });
    await db().subEvent.deleteMany({ where: { accountId: { in: ids } } });
    await db().appNotification.deleteMany({ where: { accountId: { in: ids } } });
    await db().academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminEmail: { contains: run } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("projects a yearly subscription with its Stripe cadence and keeps access on the App rules", async () => {
    const a = await account("yearly");
    const sub = subscription(a.id, { interval: "year", amount: 19000 });
    expect(await m.sync.syncSubscription(sub, undefined, at(0))).toBe(true);
    expect(await plan(a.id)).toBe("ACTIVE");
    expect(await state(a.id)).toMatchObject({ subscriptionId: sub.id, status: "active", cadence: "YEARLY", amountCents: 19000, currency: "EUR", syncState: "CONFIRMED" });
  });

  it("ignores an older event that arrives after a newer one, for both the projection and the plan", async () => {
    const a = await account("order");
    const active = subscription(a.id);
    const cancelling = { ...active, cancel_at_period_end: true } as Stripe.Subscription;
    await m.sync.syncSubscription(cancelling, undefined, at(20));
    await m.sync.syncSubscription(active, undefined, at(10)); // delivered late
    expect(await plan(a.id)).toBe("CANCELED_UNTIL_END");
    expect(await state(a.id)).toMatchObject({ cancelAtPeriodEnd: true, subscriptionSourceAt: at(20) });
    // The same event again (Stripe retry) is accepted and changes nothing.
    await m.sync.syncSubscription(cancelling, undefined, at(20));
    expect(await db().subEvent.count({ where: { accountId: a.id, type: "CANCELED" } })).toBe(1);
  });

  it("records failure, failed retry and recovery once each, with the next attempt only while Stripe retries", async () => {
    const a = await account("dunning");
    const sub = subscription(a.id);
    await m.sync.syncSubscription(sub, undefined, at(0));
    const inv = invoice(sub, { status: "open", amount_paid: 0, attempt_count: 1, next_payment_attempt: T + 86_400 });
    stripeSubs.set(sub.id, { ...sub, status: "past_due" } as Stripe.Subscription);
    await m.sync.handleAppInvoice(inv, false, at(30));
    await m.sync.handleAppInvoice(inv, false, at(30)); // the same fact again
    expect(await state(a.id)).toMatchObject({ invoiceId: inv.id, invoiceKind: "FAILED", nextAttemptAt: at(86_400), invoiceAmountCents: 1900 });
    expect(await plan(a.id)).toBe("PAST_DUE");

    await m.sync.handleAppInvoice({ ...inv, attempt_count: 2, next_payment_attempt: T + 3 * 86_400 } as Stripe.Invoice, false, at(40));
    expect((await state(a.id))?.invoiceKind).toBe("RETRY");
    stripeSubs.set(sub.id, sub);
    const paid = { ...inv, status: "paid", amount_paid: 1900, attempt_count: 3, next_payment_attempt: null } as unknown as Stripe.Invoice;
    await m.sync.handleAppInvoice(paid, true, at(50));
    await m.sync.handleAppInvoice(paid, true, at(50));
    expect(await state(a.id)).toMatchObject({ invoiceKind: "RECOVERED", nextAttemptAt: null, invoiceStatus: "paid" });
    expect(await plan(a.id)).toBe("ACTIVE");
    const history = await db().subEvent.findMany({ where: { accountId: a.id, stripeRef: inv.id }, orderBy: { at: "asc" } });
    expect(history.map((e) => e.type)).toEqual(["PAYMENT_FAILED", "PAYMENT_FAILED", "PAID"]);
    // An older invoice event delivered late does not replace the recovered state.
    await m.sync.handleAppInvoice({ ...inv, attempt_count: 1 } as Stripe.Invoice, false, at(35));
    expect((await state(a.id))?.invoiceKind).toBe("RECOVERED");
    expect(sent.filter((mail) => mail.tag === "billing_failed")).toHaveLength(1);
  });

  it("marks a zero invoice as such and flags the state unconfirmed when Stripe cannot be reached", async () => {
    const a = await account("zero");
    const sub = subscription(a.id);
    await m.sync.syncSubscription(sub, undefined, at(0));
    await m.sync.handleAppInvoice(invoice(sub, { amount_paid: 0, amount_due: 0 }), true, at(5));
    expect((await state(a.id))?.invoiceKind).toBe("ZERO");
    failRetrieve = true;
    await expect(m.sync.handleAppInvoice(invoice(sub), true, at(60))).rejects.toThrow("Stripe unreachable");
    expect(await state(a.id)).toMatchObject({ syncState: "UNCONFIRMED", invoiceKind: "ZERO", cadence: "MONTHLY" });
    failRetrieve = false;
    await m.sync.handleAppInvoice(invoice(sub), true, at(70));
    expect(await state(a.id)).toMatchObject({ syncState: "CONFIRMED", invoiceKind: "PAID", syncError: null });
  });

  it("reports unowned subscriptions, missing ones and plan mismatches, and resyncs through the webhook path", async () => {
    const a = await account("mismatch");
    const sub = subscription(a.id);
    await m.sync.syncSubscription(sub, undefined, at(0));
    await db().academyLearner.update({ where: { id: a.id }, data: { plan: "FREE" } }); // drifted
    const orphan = subscription(`nobody${run}`);
    const gone = await account("gone");
    await db().academyLearner.update({ where: { id: gone.id }, data: { stripeSubId: `sub_${run}_missing`, plan: "ACTIVE" } });

    const report = await m.reconcile.reconcileAppSubscriptions({ stripe: fakeStripe as never });
    expect(report!.unmatched).toEqual(expect.arrayContaining([{ subscriptionId: orphan.id, status: "active" }]));
    expect(report!.missingInStripe).toEqual(expect.arrayContaining([{ accountId: gone.id, subscriptionId: `sub_${run}_missing` }]));
    expect(report!.planMismatch).toEqual(expect.arrayContaining([expect.objectContaining({ accountId: a.id, stored: "FREE", stripe: "ACTIVE" })]));
    expect(await plan(a.id)).toBe("FREE"); // report only

    const fixed = await m.reconcile.reconcileAppSubscriptions({ stripe: fakeStripe as never, resync: true });
    expect(fixed!.resynced).toBeGreaterThanOrEqual(1);
    expect(await plan(a.id)).toBe("ACTIVE");
    stripeSubs.delete(orphan.id);
  });

  it("APP-139 queue: cadence views, debt only when unpaid, offered PRO never listed as paying, billing capability only", async () => {
    const view = await import("@/lib/admin/app-subscriptions");
    const billing = await prisma.user.create({ data: { email: `billing-${run}@example.test`, password: "x", appAdminCapabilities: ["billing:read"] }, select: { id: true, email: true } });
    const support = await prisma.user.create({ data: { email: `support-${run}@example.test`, password: "x", appAdminCapabilities: ["support:operate"] }, select: { id: true, email: true } });
    const now = Date.now();
    const rows = {
      monthly: { status: "active", cadence: "MONTHLY", amountCents: 1900, currency: "EUR" },
      yearly: { status: "active", cadence: "YEARLY", amountCents: 19000, currency: "EUR" },
      overdue: { status: "past_due", cadence: "MONTHLY", invoiceKind: "FAILED", invoiceStatus: "open" },
      settled: { status: "past_due", cadence: "MONTHLY", invoiceKind: "PAID", invoiceStatus: "paid" },
      recovered: { status: "active", cadence: "MONTHLY", invoiceKind: "RECOVERED", invoiceStatus: "paid", invoiceAt: new Date(now - 86_400_000) },
      ending: { status: "active", cadence: "YEARLY", cancelAtPeriodEnd: true },
      unconfirmed: { status: "active", cadence: "MONTHLY", syncState: "UNCONFIRMED" },
    } as const;
    const ids: Record<string, string> = {};
    for (const [name, data] of Object.entries(rows)) {
      const a = await account(`q-${name}`);
      ids[name] = a.id;
      await db().billingState.create({ data: { accountId: a.id, subscriptionId: `sub_${run}_${name}`, ...data } });
    }
    const offered = await account("q-offered");
    await db().academyLearner.update({ where: { id: offered.id }, data: { proGrantEndsAt: new Date(now + 86_400_000) } });

    operator = support;
    await expect(view.readAppSubscriptions({ view: "all" })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = billing;
    const listed = async (v: string) => {
      const out = new Set<string>();
      for (let page = 1; ; page++) {
        const r = await view.readAppSubscriptions({ view: v, page: String(page) });
        r.rows.forEach((row) => out.add(row.accountId));
        if (page >= r.pages) return out;
      }
    };
    const mine = (set: Set<string>) => Object.entries(ids).filter(([, id]) => set.has(id)).map(([n]) => n).sort();
    expect(mine(await listed("monthly"))).toEqual(["monthly", "overdue", "recovered", "settled", "unconfirmed"]);
    expect(mine(await listed("yearly"))).toEqual(["ending", "yearly"]);
    expect(mine(await listed("overdue"))).toEqual(["overdue"]);
    expect(mine(await listed("recovered"))).toEqual(["recovered"]);
    expect(mine(await listed("ending"))).toEqual(["ending"]);
    expect(mine(await listed("unconfirmed"))).toEqual(["unconfirmed"]);
    expect((await listed("all")).has(offered.id)).toBe(false);
    const first = await view.readAppSubscriptions({});
    expect(first.canManage).toBe(false);
    expect(first.monthlyEquivalent.find((m) => m.currency === "EUR")!.cents).toBeGreaterThanOrEqual(1900 + Math.round(19000 / 12));
    expect(await prisma.adminAccessLog.count({ where: { adminId: billing.id, action: "VIEW", targetType: "BILLING_QUEUE" } })).toBeGreaterThan(0);
    operator = null;
  });
});
