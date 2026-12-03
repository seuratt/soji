import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { POST as stripeWebhook } from "@/app/api/webhooks/stripe/route";
import { startCheckout, startTrial } from "@/app/actions/app-billing";
import { handleAppCheckout, syncSubscription } from "./billing-sync";
import { reconcileDueCheckouts } from "./checkout-reconcile";
import { getEntitlement } from "./entitlements";
import { occupiedSeats } from "./seats";
import { sendTrialNotices } from "./trial-notices";
import { confirmLink, groupPriceFor, restoreFounderReservation, seatsGiven } from "@/lib/pro/waitlist";
import { placeFor } from "@/lib/pro/waves";
import { hashToken, newSecret } from "@/lib/academy/crypto";
import { DAY_MS, WINDOW_MS } from "@/lib/pro/window";

const fixtures = vi.hoisted(() => ({
  mail: vi.fn(),
  create: vi.fn(),
  retrieve: vi.fn(),
  expire: vi.fn(),
  subscription: vi.fn(),
  prices: vi.fn(),
  event: vi.fn(),
}));
vi.mock("@/lib/cv/stripe", () => ({
  getStripe: () => ({
    prices: { list: fixtures.prices },
    webhooks: { constructEvent: fixtures.event },
    subscriptions: { retrieve: fixtures.subscription },
    checkout: { sessions: { create: fixtures.create, retrieve: fixtures.retrieve, expire: fixtures.expire } },
  }),
  stripeTestMode: () => true,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/app/gate", () => ({ appVisible: async () => true }));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "dev", sendTransactional: fixtures.mail }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => {
    const account = await prisma.academyLearner.findUniqueOrThrow({ where: { id: caller.getStore() } });
    return { account, ent: getEntitlement(account, new Date()) };
  },
}));

const caller = new AsyncLocalStorage<string>();
const runAs = <T>(id: string, work: () => Promise<T>) => caller.run(id, work);
const enabled = process.env.SOJI_FOUNDER_MYSQL_TEST === "1";
const account = (email: string) => prisma.academyLearner.findUniqueOrThrow({ where: { email } });
const founderEmail = (n: number) => `app047-founder-${n}@example.test`;
const price = (cents: number, interval: "month" | "year") => ({
  id: `price_${cents}`, currency: "eur", unit_amount: cents, created: 1, recurring: { interval, interval_count: 1 },
});

async function founderRows(total: number, end: Date) {
  const numbers = Array.from({ length: total }, (_, i) => i + 1);
  await prisma.academyLearner.createMany({ data: numbers.map((n) => ({
    name: "Fixture", email: founderEmail(n), locale: "pt", plan: "TRIAL", trialEndsAt: end, trialUsedAt: new Date(end.getTime() - 7 * DAY_MS),
  })) });
  await prisma.proWaitlist.createMany({ data: numbers.map((n) => ({
    email: founderEmail(n), locale: "pt", tokenHash: randomUUID(), tokenAt: end, consentAt: end,
    confirmedAt: new Date(end.getTime() - DAY_MS), ...placeFor(n),
  })) });
}

async function cleanFixtures() {
  const rows = await prisma.academyLearner.findMany({ where: { email: { startsWith: "app047-" } }, select: { id: true } });
  const ids = rows.map((row) => row.id);
  await prisma.stripeEvent.deleteMany({ where: { id: { startsWith: "evt_app047_" } } });
  await prisma.trialNotice.deleteMany({ where: { accountId: { in: ids } } });
  await prisma.subEvent.deleteMany({ where: { accountId: { in: ids } } });
  await prisma.adminAccessLog.deleteMany({ where: { accountId: { in: ids } } });
  await prisma.appNotification.deleteMany({ where: { accountId: { in: ids } } });
  await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  await prisma.proWaitlist.deleteMany({ where: { email: { startsWith: "app047-" } } });
}

describe.skipIf(!enabled)("founder launch against local MySQL", () => {
  let local = false;
  beforeAll(() => {
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
    const url = new URL(process.env.DATABASE_URL ?? "");
    if (url.protocol !== "mysql:" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.pathname !== "/soji_founder_047_test") {
      throw new Error("Use only the isolated local soji_founder_047_test database");
    }
    local = true;
    vi.stubEnv("STRIPE_APP_PRODUCT", "prod_fixture");
  });
  beforeEach(async () => {
    await cleanFixtures();
    vi.resetAllMocks();
    fixtures.mail.mockResolvedValue({ ok: true, provider: "stub" });
    fixtures.prices.mockResolvedValue({ data: [price(1900, "month"), price(19000, "year"), price(2400, "month"), price(2900, "month")] });
    for (const [key, value] of Object.entries({ app_enabled: "true", app_billing_enabled: "true", app_trial_emails_enabled: "true", app_seat_cap: "50" })) {
      await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
  });
  afterAll(async () => {
    if (!local) return;
    await cleanFixtures();
    await prisma.$disconnect();
    vi.unstubAllEnvs();
  });

  it("releases expired trials and serializes admission for the last of 50 seats", async () => {
    const now = new Date();
    const past = new Date(+now - DAY_MS);
    await prisma.academyLearner.createMany({ data: Array.from({ length: 50 }, (_, i) => ({
      email: `app047-expired-${i}@example.test`, name: "Expired", plan: "TRIAL", trialEndsAt: past, trialUsedAt: past,
    })) });
    expect((await occupiedSeats(prisma, now, true)).size).toBe(0);
    await prisma.academyLearner.createMany({ data: Array.from({ length: 49 }, (_, i) => ({
      email: `app047-active-${i}@example.test`, name: "Active", plan: i === 0 ? "CANCELED_UNTIL_END" : "ACTIVE",
      currentPeriodEnd: new Date(+now + DAY_MS),
    })) });
    const [a, b] = await Promise.all(["a", "b"].map((label) => prisma.academyLearner.create({
      data: { email: `app047-new-${label}@example.test`, name: "New", emailVerifiedAt: now },
    })));
    const results = await Promise.all([a, b].map((row) => runAs(row.id, startTrial)));
    expect(results).toContainEqual({ ok: true });
    expect(results).toContainEqual({ ok: false, error: "full" });
    expect((await occupiedSeats(prisma, new Date(), true)).size).toBe(50);
  });

  it("converts an existing seat at €19, protects a paid session during reconciliation and releases the other 49", async () => {
    const end = new Date(Date.now() - 30_000);
    await founderRows(50, end);
    await sendTrialNotices(end, 200);
    const learner = await account(founderEmail(1));
    expect(learner.founderWindowEndsAt?.getTime()).toBe(+end + WINDOW_MS);
    expect((await occupiedSeats(prisma, new Date(), true)).size).toBe(50);
    expect(placeFor((await seatsGiven()) + 1)).toEqual({ wave: 2, seat: 1 });
    const newcomer = await prisma.academyLearner.create({
      data: { email: "app047-waiting@example.test", name: "Waiting", emailVerifiedAt: end },
    });
    expect(await runAs(newcomer.id, startTrial)).toEqual({ ok: false, error: "full" });

    const session = { id: "cs_test_founder", status: "open", payment_status: "unpaid", mode: "subscription", url: "https://checkout.stripe.test/founder" } as unknown as Stripe.Checkout.Session;
    fixtures.create.mockImplementation(async (params: Stripe.Checkout.SessionCreateParams) => {
      Object.assign(session, { metadata: params.metadata, client_reference_id: params.client_reference_id });
      return session;
    });
    const result = await runAs(learner.id, () => startCheckout("month"));
    expect(result).toEqual({ ok: true, url: session.url });
    expect(fixtures.create.mock.calls[0]?.[0].line_items).toEqual([{ price: "price_1900", quantity: 1 }]);
    fixtures.retrieve.mockResolvedValue(session);
    expect(await runAs(learner.id, () => startCheckout("month"))).toEqual(result);
    expect(fixtures.create).toHaveBeenCalledTimes(1);

    const sub = { id: "sub_test_founder", status: "past_due", cancel_at_period_end: false, customer: "cus_test_founder",
      metadata: session.metadata, items: { data: [{ price: { product: "prod_fixture" }, current_period_end: Math.floor(+end / 1000) + 31 * 86400 }] } } as unknown as Stripe.Subscription;
    await syncSubscription(sub);
    expect((await account(learner.email)).plan).toBe("TRIAL");
    expect(await handleAppCheckout(session)).toBe(false);

    const deadline = new Date(+end + WINDOW_MS);
    await sendTrialNotices(new Date(+end + DAY_MS), 200);
    await sendTrialNotices(new Date(+end + 2 * DAY_MS), 200);
    // The Stripe notification has not arrived. The session completes while expiration is attempted.
    fixtures.retrieve.mockResolvedValueOnce(session).mockResolvedValue({ ...session, status: "complete", payment_status: "paid", subscription: sub.id });
    fixtures.expire.mockRejectedValueOnce(new Error("Session already complete"));
    fixtures.subscription.mockResolvedValue({ ...sub, status: "active" });
    await reconcileDueCheckouts(deadline);
    expect((await account(learner.email)).plan).toBe("ACTIVE");
    expect((await account(learner.email)).checkoutRef).toBeNull();
    expect(await handleAppCheckout({ ...session, status: "complete", payment_status: "paid", subscription: sub.id })).toBe(true);
    await sendTrialNotices(deadline, 200);
    const reservations = await prisma.proWaitlist.findMany({ where: { email: { startsWith: "app047-founder-" } } });
    expect(reservations.filter((row) => row.forfeitedAt)).toHaveLength(49);
    expect(reservations.find((r) => r.email === learner.email)?.forfeitedAt).toBeNull();
    expect((await occupiedSeats(prisma, deadline, true)).size).toBe(1);
    expect(placeFor((await seatsGiven()) + 1)).toEqual({ wave: 2, seat: 1 });
    const notices = await prisma.trialNotice.findMany({ where: { accountId: learner.id, sentAt: { not: null } } });
    expect(notices.filter((n) => n.kind.startsWith("window_")).map((n) => n.kind).sort()).toEqual(["window_day1", "window_day2", "window_day3"]);
  });

  it("processes a signed Stripe confirmation locally exactly once", async () => {
    const stripe = new Stripe("sk_test_fixture");
    const secret = "whsec_fixture_for_local_mysql";
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    fixtures.event.mockImplementation((...args: Parameters<typeof stripe.webhooks.constructEvent>) => stripe.webhooks.constructEvent(...args));
    const end = new Date(Date.now() - 60_000);
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    const ref = randomUUID();
    const metadata = { kind: "app", accountId: learner.id, checkoutRef: ref };
    await prisma.academyLearner.update({ where: { id: learner.id }, data: {
      founderWindowEndsAt: new Date(+end + WINDOW_MS), checkoutRef: ref, checkoutSessionId: "cs_test_webhook",
    } });
    fixtures.subscription.mockResolvedValue({
      id: "sub_test_webhook", status: "active", customer: "cus_test_webhook", metadata,
      items: { data: [{ price: { product: "prod_fixture" }, current_period_end: Math.floor(+end / 1000) + 31 * 86400 }] },
    });
    const request = (paid: boolean) => {
      const payload = JSON.stringify({
        id: paid ? "evt_app047_paid" : "evt_app047_pending",
        type: paid ? "checkout.session.async_payment_succeeded" : "checkout.session.completed",
        data: { object: { id: "cs_test_webhook", mode: "subscription", status: "complete", payment_status: paid ? "paid" : "unpaid",
          metadata, subscription: "sub_test_webhook", client_reference_id: learner.id } },
      });
      return new Request("http://localhost/api/webhooks/stripe", {
        method: "POST", body: payload, headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }) },
      });
    };

    expect((await stripeWebhook(request(false))).status).toBe(200);
    expect((await account(learner.email)).plan).toBe("TRIAL");
    expect((await stripeWebhook(request(true))).status).toBe(200);
    await expect((await stripeWebhook(request(true))).json()).resolves.toEqual({ ok: true, duplicate: true });
    const converted = await account(learner.email);
    expect(converted.plan).toBe("ACTIVE");
    expect(converted.checkoutRef).toBeNull();
    expect(await prisma.subEvent.count({ where: { accountId: learner.id, type: "SUBSCRIBED" } })).toBe(1);
  });

  it("keeps the place while payment is processing and releases an abandoned attempt only after Stripe closes it", async () => {
    const deadline = new Date(Date.now() + 60_000);
    const end = new Date(+deadline - WINDOW_MS);
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    const ref = randomUUID();
    await prisma.academyLearner.update({
      where: { id: learner.id },
      data: { founderWindowEndsAt: deadline, checkoutRef: ref, checkoutSessionId: "cs_test_pending", checkoutReviewAt: deadline },
    });
    fixtures.retrieve.mockResolvedValue({
      id: "cs_test_pending", status: "complete", payment_status: "unpaid", subscription: "sub_test_pending",
    });
    fixtures.subscription.mockResolvedValue({ status: "incomplete" });
    await reconcileDueCheckouts(deadline);
    expect((await sendTrialNotices(deadline)).forfeited).toBe(0);
    expect((await occupiedSeats(prisma, deadline, true)).size).toBe(1);
    fixtures.subscription.mockResolvedValue({ status: "incomplete_expired" });
    const next = new Date(+deadline + 11 * 60_000);
    await reconcileDueCheckouts(next);
    expect((await account(learner.email)).checkoutRef).toBeNull();
    expect((await sendTrialNotices(next)).forfeited).toBe(1);
    expect((await occupiedSeats(prisma, next, true)).size).toBe(0);
  });

  it("renews the promised notice for an existing trial with a notice from the old schedule", async () => {
    const now = new Date();
    const end = new Date(+now - 9 * DAY_MS);
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    await prisma.trialNotice.createMany({ data: ["window_day1", "window_day2"].map((kind) => ({
      accountId: learner.id, kind, dueAt: end, sentAt: end,
    })) });
    expect((await sendTrialNotices(now, 1)).deferred).toBe(0);
    expect((await account(learner.email)).founderWindowEndsAt).toEqual(new Date(+now + WINDOW_MS));
    expect(fixtures.mail).toHaveBeenCalledTimes(1);
  });

  it("honors a linked seat for exactly one account across pricing and operational capacity", async () => {
    const end = new Date(Date.now() - 30_000);
    await founderRows(1, end);
    const original = await account(founderEmail(1));
    const target = await prisma.academyLearner.create({ data: {
      email: "app047-new-holder@example.test", name: "Holder", plan: "TRIAL", trialEndsAt: end, trialUsedAt: end,
    } });
    const token = newSecret();
    await prisma.proWaitlist.update({
      where: { email: original.email },
      data: { linkTokenHash: hashToken(token), linkTokenAt: end, linkAccountId: target.id },
    });
    await prisma.academyLearner.update({ where: { id: original.id }, data: { checkoutRef: "test-pending" } });
    expect(await confirmLink(token)).toEqual({ state: "invalid" });
    await prisma.academyLearner.update({ where: { id: original.id }, data: { checkoutRef: null } });

    const outcomes = await Promise.all([confirmLink(token), confirmLink(token)]);
    expect(outcomes.filter((result) => result.state === "linked")).toHaveLength(1);
    expect(await groupPriceFor(original, new Date(), true)).toMatchObject({ wave: null, price: { month: 2900 } });
    expect(await groupPriceFor(target, new Date(), true)).toMatchObject({ wave: 1, price: { month: 1900 } });
    expect([...await occupiedSeats(prisma, new Date(), true)]).toEqual([target.id]);
    await sendTrialNotices(new Date());
    expect((await account(original.email)).founderWindowEndsAt).toBeNull();
    expect((await account(target.email)).founderWindowEndsAt).toBeInstanceOf(Date);
  });

  it("restores the original seat with a fresh notice and a single admin audit", async () => {
    const now = new Date();
    const end = new Date(+now - 5 * DAY_MS);
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    const previousDeadline = new Date(+end + WINDOW_MS);
    await prisma.academyLearner.update({
      where: { id: learner.id }, data: { founderWindowEndsAt: previousDeadline },
    });
    const row = await prisma.proWaitlist.update({
      where: { email: learner.email }, data: { forfeitedAt: previousDeadline },
    });
    await prisma.trialNotice.createMany({ data: ["window_day1", "window_day2", "window_day3", "window_forfeit"].map((kind) => ({
      accountId: learner.id, kind, dueAt: end, sentAt: end,
    })) });
    expect(await restoreFounderReservation(row.id, "admin@example.test", "")).toBe("reason_required");
    const results = await Promise.all([
      restoreFounderReservation(row.id, "admin@example.test", "Provider incident"),
      restoreFounderReservation(row.id, "admin@example.test", "Provider incident"),
    ]);
    expect(results.sort()).toEqual(["not_released", "restored"]);
    const restored = await account(learner.email);
    expect(restored.founderWindowEndsAt).toBeNull();
    expect(await groupPriceFor(restored, now, true)).toMatchObject({ wave: 1, price: { month: 1900 } });
    expect(await prisma.adminAccessLog.findMany({ where: { accountId: learner.id } })).toMatchObject([
      { adminEmail: "admin@example.test", action: "EDIT", field: "Founder restored: Provider incident" },
    ]);

    fixtures.mail.mockResolvedValueOnce({ ok: false, error: "provider unavailable" });
    expect((await sendTrialNotices(now)).failed).toBe(1);
    expect((await account(learner.email)).founderWindowEndsAt).toBeNull();
    const accepted = new Date(+now + 10 * 60_000);
    expect((await sendTrialNotices(accepted)).sent).toBe(1);
    expect((await account(learner.email)).founderWindowEndsAt).toEqual(new Date(+accepted + WINDOW_MS));
    expect(await prisma.proWaitlist.findUnique({ where: { id: row.id } })).toMatchObject({ wave: 1, seat: 1, forfeitedAt: null });
  });

  it("starts a late confirmation's full window without adding a capacity hold", async () => {
    const now = new Date();
    const end = new Date(+now - 9 * DAY_MS);
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    await prisma.proWaitlist.update({ where: { email: learner.email }, data: { confirmedAt: now } });
    expect((await occupiedSeats(prisma, now, true)).size).toBe(0);
    const accepted = new Date(+now + 10 * 60_000);
    expect((await sendTrialNotices(now, 40, () => accepted)).sent).toBe(1);
    const fresh = await account(learner.email);
    expect(fresh.founderWindowEndsAt).toEqual(new Date(+accepted + WINDOW_MS));
    expect(await groupPriceFor(fresh, new Date(+accepted + DAY_MS), true)).toMatchObject({ price: { month: 1900 } });
    expect((await sendTrialNotices(new Date(+accepted + WINDOW_MS))).forfeited).toBe(1);
  });

  it("keeps the founder price through the paid period and uses the open price after final cancellation", async () => {
    const now = new Date();
    await founderRows(50, now);
    const learner = await account(founderEmail(1));
    const reservation = await prisma.proWaitlist.findUniqueOrThrow({ where: { email: learner.email } });
    const sub = { id: "sub_app047_canceled", status: "active", cancel_at_period_end: true, customer: "cus_app047_canceled",
      metadata: { kind: "app", accountId: learner.id, checkoutRef: "paid-checkout", founderSeatId: reservation.id, group: "1" },
      items: { data: [{ price: { product: "prod_fixture" }, current_period_end: Math.floor(+now / 1000) + 86400 }] },
    } as unknown as Stripe.Subscription;
    await prisma.academyLearner.update({ where: { id: learner.id }, data: { plan: "ACTIVE", stripeSubId: sub.id } });
    await syncSubscription(sub);
    expect(await groupPriceFor(await account(learner.email), now, true)).toMatchObject({ price: { month: 1900 } });
    await syncSubscription({ ...sub, status: "canceled" });
    await syncSubscription({ ...sub, status: "canceled" });
    expect(await groupPriceFor(await account(learner.email), new Date(), true)).toMatchObject({ forfeited: true, price: { month: 2400 } });
    expect(await seatsGiven()).toBe(50);
    expect(await prisma.subEvent.count({ where: { accountId: learner.id, type: "ENDED" } })).toBe(1);
  });

  it("keeps the price through old trials, failed mail and an interrupted send until 72 hours after acceptance", async () => {
    const end = new Date(Date.now() - 9 * DAY_MS);
    const now = new Date();
    await founderRows(1, end);
    const learner = await account(founderEmail(1));
    expect(await groupPriceFor(learner, now, true)).toMatchObject({ wave: 1, forfeited: false });
    fixtures.mail.mockResolvedValueOnce({ ok: false, error: "provider unavailable" });
    expect((await sendTrialNotices(now)).failed).toBe(1);
    expect((await account(learner.email)).founderWindowEndsAt).toBeNull();
    await prisma.trialNotice.updateMany({
      where: { accountId: learner.id, kind: "window_day1" },
      data: { claimedUntil: new Date(+now + 4 * 60_000) },
    });
    expect((await sendTrialNotices(new Date(+now + 60_000))).sent).toBe(0);
    const retryAt = new Date(+now + 10 * 60_000);
    const acceptedAt = new Date(+retryAt + 1000);
    const outcomes = await Promise.all([
      sendTrialNotices(retryAt, 40, () => acceptedAt),
      sendTrialNotices(retryAt, 40, () => acceptedAt),
    ]);
    expect(outcomes.reduce((sum, item) => sum + item.sent, 0)).toBe(1);
    const updated = await account(learner.email);
    const deadline = new Date(+acceptedAt + WINDOW_MS);
    expect(updated.founderWindowEndsAt).toEqual(deadline);
    expect(await groupPriceFor(updated, new Date(+deadline - 1), true)).toMatchObject({ wave: 1, forfeited: false });
    await sendTrialNotices(new Date(+acceptedAt + DAY_MS));
    await sendTrialNotices(new Date(+acceptedAt + 2 * DAY_MS));
    expect((await sendTrialNotices(deadline)).forfeited).toBe(1);
    expect((await sendTrialNotices(deadline)).sent).toBe(0);
    const notices = await prisma.trialNotice.findMany({ where: { accountId: learner.id, sentAt: { not: null } } });
    expect(notices.map((n) => n.kind).sort()).toEqual(["window_day1", "window_day2", "window_day3", "window_forfeit"]);
  });
});
