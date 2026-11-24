import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { MailMessage } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";

/**
 * APP-138/139/147 against the real Stripe sandbox (test key only, network required, run on purpose):
 *   set -a; . ./.env.stripe-test; set +a
 *   SOJI_STRIPE_SANDBOX_TEST=1 APP_DB=mysql DATABASE_URL=mysql://root@127.0.0.1:33880/soji_stripe_sandbox vitest run <this file>
 * Fixtures come from scripts/stripe-sandbox-setup.ts. Every Stripe object made here is deleted at the end.
 */
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (_m: MailMessage) => ({ ok: true, provider: "dev", id: "local" })),
}));

const key = process.env.STRIPE_SECRET_KEY ?? "";
const runIt = process.env.SOJI_STRIPE_SANDBOX_TEST === "1" && /^(sk|rk)_test_/.test(key);
const DAY = 86_400;

describe.skipIf(!runIt)("Stripe sandbox validation (APP-138/139/147)", () => {
  const run = randomUUID().slice(0, 8);
  let stripe: Stripe;
  const cleanup: (() => Promise<unknown>)[] = [];
  let m: {
    sync: typeof import("./billing-sync"); chg: typeof import("./subscription-changes"); subs: typeof import("@/lib/admin/app-subscriptions");
  };
  let billing: { id: string; email: string };
  const priceOf = async (k: string) => (await stripe.prices.list({ lookup_keys: [k] })).data[0]!;
  const state = (accountId: string) => prisma.billingState.findUnique({ where: { accountId } });
  const account = async (name: string) => prisma.academyLearner.create({ data: { email: `sbx-${name}-${run}@example.test`, name, src: "app", emailVerifiedAt: new Date() }, select: { id: true } });
  const subscribe = async (accountId: string, priceKey: string, clock?: string) => {
    const customer = await stripe.customers.create({ email: `sbx-${run}@example.test`, payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" }, ...(clock ? { test_clock: clock } : {}) });
    if (!clock) cleanup.push(() => stripe.customers.del(customer.id));
    const sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price: (await priceOf(priceKey)).id }], metadata: { kind: "app", accountId, founderSeatId: "sbx-seat", group: "1" } });
    await prisma.academyLearner.update({ where: { id: accountId }, data: { stripeSubId: sub.id, stripeCustomerId: customer.id } });
    return { customer, sub };
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/soji_stripe_sandbox" || process.env.APP_DB !== "mysql") throw new Error("Use the isolated soji_stripe_sandbox MySQL database");
    if (!process.env.STRIPE_APP_PRODUCT) throw new Error("Set STRIPE_APP_PRODUCT to the sandbox product (scripts/stripe-sandbox-setup.ts)");
    stripe = new Stripe(key);
    m = { sync: await import("./billing-sync"), chg: await import("./subscription-changes"), subs: await import("@/lib/admin/app-subscriptions") };
    billing = await prisma.user.create({ data: { email: `sbx-billing-${run}@example.test`, password: "x", appAdminCapabilities: ["billing:write", "billing:read"] }, select: { id: true, email: true } });
    operator = billing;
  }, 60_000);

  afterAll(async () => {
    for (const step of cleanup.reverse()) await step().catch(() => {});
    if (billing) {
      await prisma.adminAccessLog.deleteMany({ where: { adminId: billing.id } });
      await prisma.user.delete({ where: { id: billing.id } }).catch(() => {});
    }
  }, 120_000);

  it("projects a real founder subscription and its paid invoice; monthly → yearly charges Stripe's proration once", async () => {
    const a = await account("cadence");
    const { sub } = await subscribe(a.id, "soji_pro_founder1_month");
    cleanup.push(() => stripe.subscriptions.cancel(sub.id));
    expect(await m.sync.syncSubscription(await stripe.subscriptions.retrieve(sub.id))).toBe(true);
    const first = await stripe.invoices.retrieve(String(sub.latest_invoice));
    await m.sync.handleAppInvoice(first, true, new Date(first.created * 1000));
    expect(await state(a.id)).toMatchObject({ cadence: "MONTHLY", amountCents: 1900, currency: "EUR", status: "active", invoiceKind: "PAID", invoiceAmountCents: 1900 });

    const preview = await m.chg.previewSubscriptionChange(a.id, "TO_YEARLY");
    if (!preview.ok) throw new Error(preview.refusal);
    expect(preview).toMatchObject({ fromAmount: 1900, toAmount: 19000 });
    expect(preview.amountDueCents).toBeGreaterThan(17000); // 190 € minus the unused part of the month
    expect(preview.amountDueCents).toBeLessThanOrEqual(17100);
    const input = { accountId: a.id, kind: "TO_YEARLY", reason: "Sandbox", fingerprint: preview.fingerprint, prorationDate: preview.prorationDate };
    expect(await m.chg.applySubscriptionChange(input)).toBe("confirmed");
    expect(await m.chg.applySubscriptionChange(input)).toBe("confirmed"); // retry: no second operation
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.items.data[0]!.price.unit_amount).toBe(19000);
    expect(after.metadata.founderSeatId).toBe("sbx-seat");
    const invoices = await stripe.invoices.list({ subscription: sub.id, limit: 10 });
    expect(invoices.data.filter((i) => i.billing_reason === "subscription_update")).toHaveLength(1);
    expect(invoices.data.find((i) => i.billing_reason === "subscription_update")?.amount_paid).toBe(preview.amountDueCents);
    expect(await state(a.id)).toMatchObject({ cadence: "YEARLY", amountCents: 19000 });
  }, 120_000);

  it("cancels at period end and undoes it; a change made outside (portal) makes the next request stale; yearly → monthly is scheduled", async () => {
    const a = await account("cancel");
    const { sub } = await subscribe(a.id, "soji_pro_founder1_year");
    cleanup.push(() => stripe.subscriptions.cancel(sub.id).catch(() => {}));
    await m.sync.syncSubscription(await stripe.subscriptions.retrieve(sub.id));
    const go = async (kind: "CANCEL_AT_END" | "UNDO_CANCEL" | "TO_MONTHLY") => {
      const p = await m.chg.previewSubscriptionChange(a.id, kind);
      if (!p.ok) throw new Error(p.refusal);
      return { p, run: () => m.chg.applySubscriptionChange({ accountId: a.id, kind, reason: "Sandbox", fingerprint: p.fingerprint, prorationDate: p.prorationDate }) };
    };
    expect(await (await go("CANCEL_AT_END")).run()).toBe("confirmed");
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: a.id } })).plan).toBe("CANCELED_UNTIL_END");
    expect(await (await go("UNDO_CANCEL")).run()).toBe("confirmed");
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: a.id } })).plan).toBe("ACTIVE");

    const stale = await go("CANCEL_AT_END");
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true }); // as if through the portal
    expect(await stale.run()).toBe("stale");
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: a.id } })).plan).toBe("CANCELED_UNTIL_END");
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: false });
    await m.sync.syncSubscription(await stripe.subscriptions.retrieve(sub.id));

    const monthly = await go("TO_MONTHLY");
    expect(monthly.p).toMatchObject({ fromAmount: 19000, toAmount: 1900, amountDueCents: null });
    expect(await monthly.run()).toBe("confirmed");
    const scheduled = await stripe.subscriptions.retrieve(sub.id);
    const schedule = await stripe.subscriptionSchedules.retrieve(String(scheduled.schedule));
    cleanup.push(() => stripe.subscriptionSchedules.release(schedule.id).catch(() => {}));
    expect(schedule.phases.map((ph) => ph.items[0]!.price)).toEqual([
      scheduled.items.data[0]!.price.id, (await priceOf("soji_pro_founder1_month")).id,
    ]);
    expect(schedule.phases[0]!.end_date).toBe(scheduled.items.data[0]!.current_period_end);
    expect(scheduled.items.data[0]!.price.unit_amount).toBe(19000); // yearly until the end of the paid year
  }, 180_000);

  it("a renewal that fails, then recovers, is projected FAILED → RECOVERED and shows in the overdue queue meanwhile", async () => {
    const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: `soji-${run}` });
    cleanup.push(() => stripe.testHelpers.testClocks.del(clock.id));
    const a = await account("dunning");
    const { customer, sub } = await subscribe(a.id, "soji_pro_normal_month", clock.id);
    await m.sync.syncSubscription(await stripe.subscriptions.retrieve(sub.id));
    // From now on the card is declined; advance past the renewal.
    const failing = await stripe.paymentMethods.attach("pm_card_chargeCustomerFail", { customer: customer.id });
    await stripe.customers.update(customer.id, { invoice_settings: { default_payment_method: failing.id } });
    await stripe.subscriptions.update(sub.id, { default_payment_method: failing.id });
    const advance = async (seconds: number) => {
      const target = (await stripe.testHelpers.testClocks.retrieve(clock.id)).frozen_time + seconds;
      await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: target });
      for (let i = 0; i < 60; i++) {
        if ((await stripe.testHelpers.testClocks.retrieve(clock.id)).status === "ready") return;
        await new Promise((r) => setTimeout(r, 2000));
      }
      throw new Error("test clock did not settle");
    };
    await advance(32 * DAY);
    const renewal = (await stripe.invoices.list({ subscription: sub.id, limit: 5 })).data.find((i) => i.billing_reason === "subscription_cycle")!;
    expect(renewal.status).toBe("open");
    await m.sync.handleAppInvoice(renewal, false, new Date());
    // Stripe may already have retried inside the advanced window: first failure FAILED, later ones RETRY.
    expect(await state(a.id)).toMatchObject({ invoiceKind: renewal.attempt_count > 1 ? "RETRY" : "FAILED", invoiceAttempts: renewal.attempt_count, invoiceStatus: "open", status: "past_due" });
    expect((await state(a.id))?.nextAttemptAt).not.toBeNull();
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: a.id } })).plan).toBe("PAST_DUE");
    const overdue = await prisma.billingState.findMany({ where: { AND: [m.subs.viewWhere("overdue", new Date()), { accountId: a.id }] } });
    expect(overdue).toHaveLength(1);

    // The customer fixes the card; the invoice is paid on the next attempt.
    const ok = await stripe.paymentMethods.attach("pm_card_visa", { customer: customer.id });
    await stripe.subscriptions.update(sub.id, { default_payment_method: ok.id });
    const paid = await stripe.invoices.pay(renewal.id!, { payment_method: ok.id });
    expect(paid.status).toBe("paid");
    await m.sync.handleAppInvoice(paid, true, new Date());
    expect(await state(a.id)).toMatchObject({ invoiceKind: paid.attempt_count > 1 ? "RECOVERED" : "PAID", invoiceStatus: "paid", nextAttemptAt: null, status: "active" });
    expect(await prisma.billingState.count({ where: { AND: [m.subs.viewWhere("overdue", new Date()), { accountId: a.id }] } })).toBe(0);
    const history = await prisma.subEvent.findMany({ where: { accountId: a.id, stripeRef: renewal.id }, orderBy: { at: "asc" } });
    expect(history.map((h) => h.type)).toEqual(["PAYMENT_FAILED", "PAID"]);
  }, 300_000);
});
