import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

/**
 * APP-555 (D4/D5) free month against the real Stripe sandbox (test key only, network, run on purpose):
 *   set -a; . ./.env.stripe-test; set +a
 *   SOJI_STRIPE_SANDBOX_TEST=1 APP_DB=mysql DATABASE_URL=mysql://root@127.0.0.1:<port>/soji_stripe_sandbox vitest run <this file>
 * Prices come from scripts/stripe-sandbox-setup.ts. The test creates its own 100 %-off "once" coupon in test mode and deletes
 * every Stripe object it made at the end.
 */
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => (operator ? { user: operator } : null)) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async () => ({ ok: true, provider: "dev", id: "local" })),
}));

const key = process.env.STRIPE_SECRET_KEY ?? "";
const runIt = process.env.SOJI_STRIPE_SANDBOX_TEST === "1" && /^(sk|rk)_test_/.test(key);
const DAY = 86_400;
const BEFORE = new Date("2026-11-29T12:00:00Z");

describe.skipIf(!runIt)("Founder free month in the Stripe sandbox (APP-555)", () => {
  const run = randomUUID().slice(0, 8);
  let stripe: Stripe;
  let coupon: Stripe.Coupon;
  const cleanup: (() => Promise<unknown>)[] = [];
  let sync: typeof import("./billing-sync");
  let bonus: typeof import("./founder-bonus");
  let chg: typeof import("./subscription-changes");
  const priceOf = async (k: string) => (await stripe.prices.list({ lookup_keys: [k] })).data[0]!;

  /** Account + confirmed group-1 list row saved before the deadline (optionally under another e-mail, linked). */
  const founder = async (name: string, opts: { otherEmail?: boolean; windowEndsAt?: Date } = {}) => {
    const acc = await prisma.academyLearner.create({
      data: { email: `sbx555-${name}-${run}@example.test`, name, src: "app", emailVerifiedAt: new Date(), founderWindowEndsAt: opts.windowEndsAt ?? null },
    });
    const row = await prisma.proWaitlist.create({
      data: {
        email: opts.otherEmail ? `sbx555-list-${name}-${run}@example.test` : acc.email, locale: "pt", tokenHash: randomUUID().replace(/-/g, "").padEnd(64, "0"),
        tokenAt: BEFORE, consentAt: BEFORE, confirmedAt: BEFORE, wave: 1, seat: 900 + Math.floor(Math.random() * 99_000), confirmedBy: "admin-bf",
        accountId: opts.otherEmail ? acc.id : null,
      },
    });
    return { acc, row };
  };
  const subscribe = async (accountId: string, rowId: string, priceKey: string, clock?: string) => {
    const customer = await stripe.customers.create({ email: `sbx555-${run}@example.test`, payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" }, ...(clock ? { test_clock: clock } : {}) });
    if (!clock) cleanup.push(() => stripe.customers.del(customer.id));
    const sub = await stripe.subscriptions.create({
      customer: customer.id, items: [{ price: (await priceOf(priceKey)).id }],
      metadata: { kind: "app", accountId, founderSeatId: rowId, group: "1" },
    });
    if (!clock) cleanup.push(() => stripe.subscriptions.cancel(sub.id).catch(() => {}));
    await prisma.academyLearner.update({ where: { id: accountId }, data: { stripeSubId: sub.id, stripeCustomerId: customer.id } });
    const first = await stripe.invoices.retrieve(String(sub.latest_invoice));
    return { customer, sub, first };
  };
  const mode = (value: "extend" | "coupon") =>
    prisma.appSetting.upsert({ where: { key: bonus.BONUS_MONTHLY_KEY }, create: { key: bonus.BONUS_MONTHLY_KEY, value }, update: { value } });
  const bonusAt = async (rowId: string) => (await prisma.proWaitlist.findUniqueOrThrow({ where: { id: rowId } })).bonusAppliedAt;
  const nextInvoice = (subscription: string) => stripe.invoices.createPreview({ subscription });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.pathname !== "/soji_stripe_sandbox" || process.env.APP_DB !== "mysql") throw new Error("Use the isolated soji_stripe_sandbox MySQL database");
    if (!process.env.STRIPE_APP_PRODUCT) throw new Error("Set STRIPE_APP_PRODUCT to the sandbox product (scripts/stripe-sandbox-setup.ts)");
    stripe = new Stripe(key);
    coupon = await stripe.coupons.create({ percent_off: 100, duration: "once", name: `SOJI founder month (sandbox ${run})` });
    cleanup.push(() => stripe.coupons.del(coupon.id));
    vi.stubEnv("FOUNDER_BF_COUPON_ID", coupon.id);
    sync = await import("./billing-sync");
    bonus = await import("./founder-bonus");
    chg = await import("./subscription-changes");
    const u = await prisma.user.create({ data: { email: `sbx555-billing-${run}@example.test`, password: "x", appAdminCapabilities: ["billing:write", "billing:read"] }, select: { id: true, email: true } });
    operator = u;
    cleanup.push(async () => {
      await prisma.adminAccessLog.deleteMany({ where: { adminId: u.id } });
      await prisma.user.delete({ where: { id: u.id } });
    });
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const step of cleanup.reverse()) await step().catch(() => {});
    await prisma.subscriptionExtension.deleteMany({ where: { subscriptionId: { startsWith: "sub_" }, accountId: { in: (await prisma.academyLearner.findMany({ where: { email: { contains: `-${run}@` } }, select: { id: true } })).map((a) => a.id) } } });
    await prisma.proWaitlist.deleteMany({ where: { email: { contains: `-${run}@` } } });
  }, 120_000);

  it("monthly (default): the next charge moves one month later, no coupon; a webhook retry changes nothing", async () => {
    await mode("extend");
    const { acc, row } = await founder("month-extend");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const periodEnd = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    const applied = await bonusAt(row.id);
    expect(applied).not.toBeNull();
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.status).toBe("trialing");
    expect(after.trial_end).toBe(bonus.addMonth(periodEnd));
    expect(after.discounts).toHaveLength(0);
    const next = await nextInvoice(sub.id);
    expect(next.amount_due).toBe(1900);
    expect((await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.filter((i) => i.amount_paid > 0)).toHaveLength(1);
    await sync.handleAppInvoice(first, true, new Date());
    expect((await bonusAt(row.id))?.toISOString()).toBe(applied!.toISOString());
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } })).plan).toBe("ACTIVE");

    // Switch to yearly in the 1st month (app flow, always_invoice): nothing is charged until the free month ends, then 190 €.
    const yearly = await priceOf("soji_pro_founder1_year");
    await stripe.subscriptions.update(sub.id, { items: [{ id: after.items.data[0]!.id, price: yearly.id }], proration_behavior: "always_invoice" });
    const change = (await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.find((i) => i.billing_reason === "subscription_update");
    console.info("[APP-555] extend mode, switch in month 1: amount_due", change?.amount_due ?? "no invoice");
    expect(change?.amount_due ?? 0).toBe(0);
    const afterSwitch = await nextInvoice(sub.id);
    expect(afterSwitch.amount_due).toBe(19000);
  }, 120_000);

  it("monthly (coupon mode): the coupon goes on the subscription and the 2nd invoice is 0 €", async () => {
    await mode("coupon");
    const { acc, row } = await founder("month");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    expect(first.billing_reason).toBe("subscription_create");
    expect(first.amount_paid).toBe(1900);
    await sync.handleAppInvoice(first, true, new Date());
    const applied = await bonusAt(row.id);
    expect(applied).not.toBeNull();
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.discounts.map((d) => (typeof d === "string" ? d : d.source?.coupon && (typeof d.source.coupon === "string" ? d.source.coupon : d.source.coupon.id)))).toHaveLength(1);
    expect(after.metadata.founderBonus).toBe("month");
    expect((await nextInvoice(sub.id)).amount_due).toBe(0);
    await sync.handleAppInvoice(first, true, new Date());
    expect((await bonusAt(row.id))?.toISOString()).toBe(applied!.toISOString());
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } })).plan).toBe("ACTIVE");
  }, 120_000);

  it("yearly: the renewal moves one month later without proration (13-month first year); the account stays ACTIVE", async () => {
    const { acc, row } = await founder("year");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_year");
    const periodEnd = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.status).toBe("trialing");
    expect(after.trial_end).toBe(bonus.addMonth(periodEnd));
    const next = await nextInvoice(sub.id);
    expect(next.amount_due).toBe(19000);
    expect(next.period_end ?? 0).toBeGreaterThanOrEqual(bonus.addMonth(periodEnd) - DAY);
    const invoices = await stripe.invoices.list({ subscription: sub.id, limit: 10 });
    expect(invoices.data.filter((i) => i.amount_paid > 0)).toHaveLength(1); // nothing charged or credited by the move
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } })).plan).toBe("ACTIVE");
  }, 120_000);

  it("account with another e-mail than the list row (linked): the bonus follows the row", async () => {
    const { acc, row } = await founder("linked", { otherEmail: true });
    const { first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    await mode("extend");
    await sync.handleAppInvoice(first, true, new Date());
    expect(await bonusAt(row.id)).not.toBeNull();
  }, 120_000);

  it("no bonus: first payment after the founder window; cancelled (at period end) before the invoice is handled", async () => {
    const late = await founder("late", { windowEndsAt: new Date(Date.now() - DAY * 1000) });
    const a = await subscribe(late.acc.id, late.row.id, "soji_pro_founder1_month");
    await sync.handleAppInvoice(a.first, true, new Date());
    expect(await bonusAt(late.row.id)).toBeNull();
    expect((await nextInvoice(a.sub.id)).amount_due).toBe(1900);

    const quit = await founder("quit");
    const b = await subscribe(quit.acc.id, quit.row.id, "soji_pro_founder1_month");
    await stripe.subscriptions.update(b.sub.id, { cancel_at_period_end: true });
    await sync.handleAppInvoice(b.first, true, new Date());
    expect(await bonusAt(quit.row.id)).toBeNull();
  }, 120_000);

  it("refund within 14 days, then cancel: nothing else is charged", async () => {
    await mode("extend");
    const { acc, row } = await founder("refund");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    await sync.handleAppInvoice(first, true, new Date());
    const payments = await stripe.invoicePayments.list({ invoice: first.id! });
    const pi = payments.data[0]?.payment.payment_intent;
    const refund = await stripe.refunds.create({ payment_intent: typeof pi === "string" ? pi : pi!.id });
    expect(refund.amount).toBe(1900);
    const ended = await stripe.subscriptions.cancel(sub.id);
    expect(ended.status).toBe("canceled");
    await sync.syncSubscription(ended);
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } })).plan).toBe("FREE");
    const invoices = await stripe.invoices.list({ subscription: sub.id, limit: 10 });
    expect(invoices.data.filter((i) => i.amount_paid > 0)).toHaveLength(1); // the moved renewal adds a 0 € invoice, never a charge
    expect(invoices.data.every((i) => i.amount_due <= 1900)).toBe(true);
  }, 120_000);

  it("coupon mode, monthly → yearly in the 1st month (coupon not used yet): the coupon pays the whole switch (why it is not the default)", async () => {
    await mode("coupon");
    const { acc, row } = await founder("switch1");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    await sync.handleAppInvoice(first, true, new Date());
    const cur = await stripe.subscriptions.retrieve(sub.id);
    const yearly = await priceOf("soji_pro_founder1_year");
    await stripe.subscriptions.update(sub.id, { items: [{ id: cur.items.data[0]!.id, price: yearly.id }], proration_behavior: "always_invoice" });
    const invoices = await stripe.invoices.list({ subscription: sub.id, limit: 10 });
    const change = invoices.data.find((i) => i.billing_reason === "subscription_update")!;
    // Sandbox 02/12: lines "Unused time … -19 €" and "Remaining time … (with 100.0% off) 0 €": the year costs nothing and the
    // person keeps 19 € of credit. This is why the monthly bonus moves the next charge instead (default "extend").
    console.info("[APP-555] coupon mode, switch in month 1: total", change.total, "lines", change.lines.data.map((l) => l.amount).join(" "));
    expect(change.amount_due).toBe(0);
    expect(change.total).toBeLessThanOrEqual(0);
  }, 120_000);

  it("coupon mode, monthly → yearly during the free month (test clock): the 2nd invoice is 0 €, the switch is charged normally", async () => {
    await mode("coupon");
    const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: `soji555-${run}` });
    cleanup.push(() => stripe.testHelpers.testClocks.del(clock.id));
    const { acc, row } = await founder("switch2");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month", clock.id);
    await sync.handleAppInvoice(first, true, new Date());
    const target = (await stripe.testHelpers.testClocks.retrieve(clock.id)).frozen_time + 32 * DAY;
    await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: target });
    for (let i = 0; i < 60 && (await stripe.testHelpers.testClocks.retrieve(clock.id)).status !== "ready"; i++) await new Promise((r) => setTimeout(r, 2000));
    const second = (await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.find((i) => i.billing_reason === "subscription_cycle")!;
    expect(second.amount_due).toBe(0);
    await sync.handleAppInvoice(second, true, new Date());
    expect((await stripe.subscriptions.retrieve(sub.id)).discounts).toHaveLength(0);
    const cur = await stripe.subscriptions.retrieve(sub.id);
    const yearly = await priceOf("soji_pro_founder1_year");
    await stripe.subscriptions.update(sub.id, { items: [{ id: cur.items.data[0]!.id, price: yearly.id }], proration_behavior: "always_invoice" });
    const change = (await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.find((i) => i.billing_reason === "subscription_update")!;
    console.info("[APP-555] switch in the free month: amount_due", change.amount_due);
    expect(change.amount_due).toBeGreaterThan(17_000);
    expect(change.amount_due).toBeLessThanOrEqual(19_000);
  }, 300_000);

  it("I1: cancel in month 1 (as from the portal) → the bonus is removed and access ends at the paid date", async () => {
    await mode("extend");
    const { acc, row } = await founder("cancel-m1");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil));
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    const changed = await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel");
    expect(changed).not.toBeNull();
    await sync.syncSubscription(changed!);
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.trial_end).toBe(paidUntil);
    expect(after.items.data[0]!.current_period_end).toBe(paidUntil);
    expect(after.cancel_at_period_end || after.cancel_at === paidUntil).toBe(true);
    expect(after.metadata.founderBonus).toBe("removed");
    const a = await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } });
    expect(a.plan).toBe("CANCELED_UNTIL_END");
    expect(a.currentPeriodEnd?.getTime()).toBe(paidUntil * 1000);
    // Repeating the webhook changes nothing more.
    expect(await bonus.revokeFounderBonus(after, stripe, "cancel")).toBeNull();
  }, 120_000);

  it("I1: refund in month 1 without cancelling → the bonus is removed, the 2nd month is charged at the paid date", async () => {
    await mode("extend");
    const { acc, row } = await founder("refund-m1");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    const payments = await stripe.invoicePayments.list({ invoice: first.id! });
    const pi = payments.data[0]?.payment.payment_intent;
    const piId = typeof pi === "string" ? pi : pi!.id;
    await stripe.refunds.create({ payment_intent: piId });
    const changed = await bonus.revokeFounderBonusOnRefund(piId, stripe);
    expect(changed).not.toBeNull();
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.trial_end).toBe(paidUntil);
    expect(after.metadata.founderBonusRemoved).toBe("refund");
    const next = await nextInvoice(sub.id);
    expect(next.amount_due).toBe(1900);
    expect(next.period_start ?? 0).toBeLessThanOrEqual(paidUntil + 60);
  }, 120_000);

  it("I1: cancel during the free month (test clock) → nothing removed, access ends at the end of the free month", async () => {
    await mode("extend");
    const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: `soji555-free-${run}` });
    cleanup.push(() => stripe.testHelpers.testClocks.del(clock.id));
    const { acc, row } = await founder("cancel-free");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month", clock.id);
    const paidUntil = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    const freeEnd = bonus.addMonth(paidUntil);
    const target = paidUntil + 3 * DAY;
    await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: target });
    for (let i = 0; i < 60 && (await stripe.testHelpers.testClocks.retrieve(clock.id)).status !== "ready"; i++) await new Promise((r) => setTimeout(r, 2000));
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    const cur = await stripe.subscriptions.retrieve(sub.id);
    expect(await bonus.revokeFounderBonus(cur, stripe, "cancel", new Date(target * 1000))).toBeNull();
    expect(cur.trial_end).toBe(freeEnd);
    expect(cur.status).toBe("trialing");
    const charged = (await stripe.invoices.list({ subscription: sub.id, limit: 10 })).data.filter((i) => i.amount_paid > 0);
    expect(charged).toHaveLength(1); // only the 1st month
  }, 300_000);

  it("R2-I1: after the bonus is removed (cancel kept as cancel_at), the App can undo the cancel; the free month stays removed", async () => {
    await mode("extend");
    const { acc, row } = await founder("undo-cancel-at");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    await sync.syncSubscription((await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel"))!);
    const cancelled = await stripe.subscriptions.retrieve(sub.id);
    expect(cancelled.cancel_at).toBe(paidUntil);
    expect((await prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } })).bonusRemovedAt).not.toBeNull();
    // A second cancel is refused as pending, a change of interval too.
    expect(await chg.previewSubscriptionChange(acc.id, "CANCEL_AT_END")).toMatchObject({ ok: false, refusal: "cancel_pending" });
    expect(await chg.previewSubscriptionChange(acc.id, "TO_YEARLY")).toMatchObject({ ok: false, refusal: "cancel_pending" });
    const undo = await chg.previewSubscriptionChange(acc.id, "UNDO_CANCEL");
    if (!undo.ok) throw new Error(undo.refusal);
    expect(await chg.applySubscriptionChange({ accountId: acc.id, kind: "UNDO_CANCEL", reason: "Sandbox", fingerprint: undo.fingerprint, prorationDate: undo.prorationDate })).toBe("confirmed");
    const back = await stripe.subscriptions.retrieve(sub.id);
    expect([back.cancel_at, back.cancel_at_period_end]).toEqual([null, false]);
    expect(back.trial_end).toBe(paidUntil); // the free month does not come back (Lead decision 02/12)
    expect((await prisma.academyLearner.findUniqueOrThrow({ where: { id: acc.id } })).plan).toBe("ACTIVE");
  }, 120_000);

  it("R2-I1: the plain form (cancel_at_period_end) is still pending and undone the same way", async () => {
    const { acc, row } = await founder("undo-cpe");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    await prisma.proWaitlist.update({ where: { id: row.id }, data: { wave: 2 } }); // no bonus here: plain subscription
    await sync.handleAppInvoice(first, true, new Date());
    const go = async (kind: "CANCEL_AT_END" | "UNDO_CANCEL") => {
      const p = await chg.previewSubscriptionChange(acc.id, kind);
      if (!p.ok) throw new Error(p.refusal);
      return chg.applySubscriptionChange({ accountId: acc.id, kind, reason: "Sandbox", fingerprint: p.fingerprint, prorationDate: p.prorationDate });
    };
    expect(await go("CANCEL_AT_END")).toBe("confirmed");
    const c = await stripe.subscriptions.retrieve(sub.id);
    expect(c.cancel_at_period_end || !!c.cancel_at).toBe(true);
    expect(await chg.previewSubscriptionChange(acc.id, "CANCEL_AT_END")).toMatchObject({ ok: false, refusal: "cancel_pending" });
    expect(await go("UNDO_CANCEL")).toBe("confirmed");
    const back = await stripe.subscriptions.retrieve(sub.id);
    expect([back.cancel_at, back.cancel_at_period_end]).toEqual([null, false]);
  }, 120_000);

  it("r3: bonus then invite days, then a month-1 cancel → only the bonus month is removed (real Stripe)", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    const { acc, row } = await founder("r3-bi");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(first, true, new Date());
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil));
    const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-inv-${run}-${row.id}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
    await game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id);
    await game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id); // retry: no-op
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil) + 7 * DAY);
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    expect(await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel")).not.toBeNull();
    expect(await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel")).toBeNull(); // retry
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.trial_end).toBe(paidUntil + 7 * DAY);
    expect(after.cancel_at_period_end || after.cancel_at === paidUntil + 7 * DAY).toBe(true);
  }, 120_000);

  it("r3: invite days before the first-invoice webhook → the free month is added after them (real Stripe)", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    const { acc, row } = await founder("r3-ib");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-inv-${run}-${row.id}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
    await game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id);
    await sync.handleAppInvoice(first, true, new Date());
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil + 7 * DAY));
    expect((await prisma.proWaitlist.findUniqueOrThrow({ where: { id: row.id } })).bonusPaidUntil?.getTime()).toBe(paidUntil * 1000);
  }, 120_000);

  it("CVM-I1: first-payment webhook and invite job at the same moment, 10 times on real Stripe: both rewards survive", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    for (let n = 0; n < 10; n++) {
      const { acc, row } = await founder(`race${n}`);
      const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
      const paidUntil = sub.items.data[0]!.current_period_end;
      const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-race-${run}-${n}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
      cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
      await Promise.all([
        sync.handleAppInvoice(first, true, new Date()),
        game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id),
      ]);
      const bonusRow = await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "BONUS", ref: row.id } } });
      const after = await stripe.subscriptions.retrieve(sub.id);
      expect(after.trial_end, `round ${n}`).toBe(paidUntil + bonusRow.seconds + 7 * DAY);
    }
  }, 600_000);

  /** The real client, except that the next update's answer is lost after Stripe executed it. */
  const losingAnswer = () => {
    let armed = true;
    return {
      ...stripe,
      coupons: stripe.coupons,
      subscriptions: {
        retrieve: (id: string) => stripe.subscriptions.retrieve(id),
        update: async (id: string, p: Stripe.SubscriptionUpdateParams, o?: Stripe.RequestOptions) => {
          const out = await stripe.subscriptions.update(id, p, o);
          if (armed) {
            armed = false;
            throw new Error("lost answer");
          }
          return out;
        },
      },
    } as unknown as Stripe;
  };

  it("CVM2-I1: Stripe executes the write, the answer is lost, the retry replays: exactly +1 month, then exactly +7 days", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    const { acc, row } = await founder("lost");
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
    const paidUntil = sub.items.data[0]!.current_period_end;
    const account = { id: acc.id, email: acc.email };
    await expect(bonus.applyFounderBonus(first, await stripe.subscriptions.retrieve(sub.id), losingAnswer(), account)).rejects.toThrow("lost answer");
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil));
    expect("applied" in (await bonus.applyFounderBonus(first, await stripe.subscriptions.retrieve(sub.id), stripe, account))).toBe(true);
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil));
    const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-lost-${run}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
    await expect(game.extendRenewal(losingAnswer() as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id)).rejects.toThrow("lost answer");
    await game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id);
    expect((await stripe.subscriptions.retrieve(sub.id)).trial_end).toBe(bonus.addMonth(paidUntil) + 7 * DAY);
    expect((await prisma.subscriptionExtension.findMany({ where: { subscriptionId: sub.id } })).map((r) => r.status)).toEqual(["APPLIED", "APPLIED"]);
  }, 180_000);

  it("CVM2-I2: an invite after a month-1 cancel moves cancel_at with the renewal; a cancel after an invite only takes the month back", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    const push = (subId: string, refId: string) => game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, subId, 7, refId);
    const invite = async (accountId: string, tag: string) => {
      const ref = await prisma.proReferral.create({ data: { accountId, inviteeId: `sbx555-${tag}-${run}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
      cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
      return ref.id;
    };
    const ends = async (subId: string) => {
      const x = await stripe.subscriptions.retrieve(subId);
      return { end: x.trial_end, cancelsAt: x.cancel_at ?? (x.cancel_at_period_end ? x.items.data[0]!.current_period_end : null) };
    };
    // Cancel first, then the invite.
    const a = await founder("c-then-i");
    const sa = await subscribe(a.acc.id, a.row.id, "soji_pro_founder1_month");
    const pa = sa.sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(sa.first, true, new Date());
    await stripe.subscriptions.update(sa.sub.id, { cancel_at_period_end: true });
    await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sa.sub.id), stripe, "cancel");
    expect(await ends(sa.sub.id)).toEqual({ end: pa, cancelsAt: pa });
    await push(sa.sub.id, await invite(a.acc.id, "ci"));
    expect(await ends(sa.sub.id)).toEqual({ end: pa + 7 * DAY, cancelsAt: pa + 7 * DAY });
    // Invite first, then the cancel.
    const b = await founder("i-then-c");
    const sb = await subscribe(b.acc.id, b.row.id, "soji_pro_founder1_month");
    const pb = sb.sub.items.data[0]!.current_period_end;
    await sync.handleAppInvoice(sb.first, true, new Date());
    await push(sb.sub.id, await invite(b.acc.id, "ic"));
    await stripe.subscriptions.update(sb.sub.id, { cancel_at_period_end: true });
    await bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sb.sub.id), stripe, "cancel");
    expect(await ends(sb.sub.id)).toEqual({ end: pb + 7 * DAY, cancelsAt: pb + 7 * DAY });
  }, 240_000);

  it("R3-I1: removing the free month (cancel in month 1) while an invite is pushed, 3 times on real Stripe: paid + 7 days", async () => {
    await mode("extend");
    const game = await import("./gamification/phase2-service");
    for (let n = 0; n < 3; n++) {
      const { acc, row } = await founder(`rmrace${n}`);
      const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder1_month");
      const paidUntil = sub.items.data[0]!.current_period_end;
      await sync.handleAppInvoice(first, true, new Date());
      await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
      const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-rmrace-${run}-${n}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
      cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
      await Promise.all([
        bonus.revokeFounderBonus(await stripe.subscriptions.retrieve(sub.id), stripe, "cancel"),
        game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id),
      ]);
      const after = await stripe.subscriptions.retrieve(sub.id);
      expect([after.trial_end, after.cancel_at ?? (after.cancel_at_period_end ? after.items.data[0]!.current_period_end : null)], `round ${n}`).toEqual([paidUntil + 7 * DAY, paidUntil + 7 * DAY]);
      expect((await prisma.subscriptionExtension.findUniqueOrThrow({ where: { kind_ref: { kind: "BONUS", ref: row.id } } })).removedAt).not.toBeNull();
    }
  }, 300_000);

  it("R3-I2: invite push fails before Stripe, Stripe renews (test clock), the retry adds 7 days after the new paid end", async () => {
    const game = await import("./gamification/phase2-service");
    const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: `soji555-renew-${run}` });
    cleanup.push(() => stripe.testHelpers.testClocks.del(clock.id));
    const { acc, row } = await founder("renew");
    await prisma.proWaitlist.update({ where: { id: row.id }, data: { wave: 2 } }); // no free month here
    const { sub, first } = await subscribe(acc.id, row.id, "soji_pro_founder2_month", clock.id);
    await sync.handleAppInvoice(first, true, new Date());
    const ref = await prisma.proReferral.create({ data: { accountId: acc.id, inviteeId: `sbx555-renew-${run}`, status: "REWARDED", reason: "renewal", days: 7, rewardedAt: new Date() } });
    cleanup.push(() => prisma.proReferral.delete({ where: { id: ref.id } }));
    const failing = { subscriptions: { retrieve: (id: string) => stripe.subscriptions.retrieve(id), update: async () => { throw new Error("stripe down"); } } };
    await expect(game.extendRenewal(failing as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id)).rejects.toThrow("stripe down");
    const paidEnd = sub.items.data[0]!.current_period_end;
    await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: paidEnd + 2 * DAY });
    for (let i = 0; i < 60 && (await stripe.testHelpers.testClocks.retrieve(clock.id)).status !== "ready"; i++) await new Promise((r) => setTimeout(r, 2000));
    const renewed = await stripe.subscriptions.retrieve(sub.id);
    const newPaidEnd = renewed.items.data[0]!.current_period_end;
    expect(newPaidEnd).toBeGreaterThan(paidEnd);
    await game.extendRenewal(stripe as unknown as import("./gamification/phase2-service").StripeSubs, sub.id, 7, ref.id, new Date((paidEnd + 2 * DAY) * 1000));
    const after = await stripe.subscriptions.retrieve(sub.id);
    expect(after.trial_end).toBe(newPaidEnd + 7 * DAY);
  }, 300_000);
});
