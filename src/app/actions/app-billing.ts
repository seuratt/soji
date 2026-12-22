"use server";

import { appDb, usingAppPostgres } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { effectivePlan } from "@/lib/app/entitlements";
import { occupiedSeats, seatTransaction } from "@/lib/app/seats";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings, isAppAdmissionsOpen, lockAppAdmissions } from "@/lib/app/settings";
import { queueTrialFirstMatch } from "@/lib/app/weekly/service";
import { appVisible } from "@/lib/app/gate";
import { providerFromEnv } from "@/lib/mail/transactional";
import { recordProEvent } from "@/lib/app/pro-funnel";
import { checkoutEvent, type ProPlan } from "@/lib/app/pro-funnel-events";

import { TRIAL_MS, mapFirstActionTrial, type FirstActionTrial, type StartTrialError } from "@/lib/app/trial-first-action";

/**
 * Free week without a card (owner decision 2026-11-11, replaces "trial with card" D5).
 * One per account, ever. Counts against the seat cap; when sign-up is closed or the cap is full, the person joins the waiting list.
 * When it ends, effectivePlan() reads it as FREE and the data becomes read-only until the person subscribes.
 */
async function runStartTrial(): Promise<{ ok: true; endsAt: Date } | { ok: false; error: StartTrialError }> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  // Audit S8: a verified e-mail before the free week, as soon as verification e-mails can actually be sent.
  const canVerify = ["brevo", "resend", "smtp", "dev"].includes(providerFromEnv());
  if (canVerify && !account.emailVerifiedAt) return { ok: false, error: "verify_email" };
  // Offered PRO (APP-136) does not consume the free week, but the two never run at the same time.
  if (ent.plan !== "FREE" || ent.granted) return { ok: false, error: "not_free" };
  if (account.trialUsedAt) return { ok: false, error: "used" };
  // Onda B: no free week for accounts created after the switch (the plan page sells the 7-day pass instead).
  const { trialOfferedFor } = await import("@/lib/pro/onda-b-server");
  if (!(await trialOfferedFor(account))) return { ok: false, error: "used" };
  if (!(await isAppAdmissionsOpen())) return { ok: false, error: "pilot_intake_paused" };
  const { preparationList } = await import("@/lib/app/preparation-load");
  const coverage = await preparationList(account.id, account.locale, true).then(jobs => jobs.some(j => j.status === "ok") ? "eligible" : jobs.some(j => j.status === "check") ? "unknown" : "zero").catch(() => "unknown");
  const result = await seatTransaction(async (tx, now, settings) => {
    if (!(await (usingAppPostgres() ? isAppAdmissionsOpen() : lockAppAdmissions(tx)))) return "pilot_intake_paused" as const;
    const fresh = await tx.academyLearner.findUnique({ where: { id: account.id } });
    if (!fresh || fresh.deletedAt) return "signed_out" as const;
    if (fresh.trialUsedAt) return "used" as const;
    if (fresh.plan !== "FREE" || fresh.checkoutRef || (fresh.proGrantEndsAt && fresh.proGrantEndsAt > now)) return "not_free" as const;
    const seats = await occupiedSeats(tx, now, settings.trialEmailsEnabled);
    if (!settings.signupOpen || seats.size >= settings.seatCap) {
      await tx.academyLearner.update({ where: { id: fresh.id }, data: { waitlistAt: fresh.waitlistAt ?? now } });
      return "full" as const;
    }
    await tx.academyLearner.update({ where: { id: fresh.id }, data: { trialCoverage:coverage, plan: "TRIAL", trialEndsAt: new Date(now.getTime() + TRIAL_MS), trialUsedAt: now, waitlistAt: null } });
    await tx.subEvent.create({ data: { accountId: fresh.id, type: "TRIAL_START", meta: { card: false, phase:"unknown", coverage, entry: fresh.entryJobSlug ? "job" : "direct" } } });
    return now;
  });
  if (typeof result === "string") return { ok: false, error: result };
  const now = result;
  if (account.onboardingStep >= 4) await queueTrialFirstMatch(account.id, now).catch(() => {});
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, endsAt: new Date(now.getTime() + TRIAL_MS) };
}

export async function startTrial(): Promise<{ ok: true } | { ok: false; error: StartTrialError }> {
  const r = await runStartTrial();
  return r.ok ? { ok: true } : r;
}

/**
 * The free week starting by itself on the first Pro-gated action (funnel audit 2026-12-11, F0.1): same eligibility, seat
 * cap, waitlist and one-per-account rule as `startTrial` (it runs the same code), only with a result the gate can act on.
 * Never called from page views, only from a click on something Pro.
 */
export async function startTrialOnFirstAction(): Promise<FirstActionTrial> {
  const r = await runStartTrial();
  const current = !r.ok && r.error === "used" ? await currentAccess().then((a) => (a.account ? { plan: a.ent.plan } : null)).catch(() => null) : null;
  return mapFirstActionTrial(r, current);
}

export async function joinWaitlist(): Promise<{ ok: boolean }> {
  if (!(await appVisible()) || !(await isAppAdmissionsOpen())) return { ok: false };
  const { account } = await currentAccess();
  if (!account) return { ok: false };
  if (!account.waitlistAt) {
    const admitted = await appDb().$transaction(async (tx) => {
      if (!(await (usingAppPostgres() ? isAppAdmissionsOpen() : lockAppAdmissions(tx)))) return false;
      await tx.academyLearner.updateMany({
        where: { id: account.id, deletedAt: null, waitlistAt: null }, data: { waitlistAt: new Date() },
      });
      return true;
    });
    if (!admitted) return { ok: false };
  }
  revalidatePath("/[locale]/app/billing", "page");
  return { ok: true };
}

/**
 * "Subscribe" (APP-040): Stripe Checkout for SOJI Pro, monthly or yearly. No Stripe trial: the free week is ours, without a card.
 * Only while `app_billing_enabled` is on (live product: real charges). An account in its free week keeps its seat; a new one
 * counts against the seat cap like a trial does.
 */
export async function startCheckout(interval: "month" | "year" | "quarter"): ReturnType<typeof runStartCheckout> {
  const r = await runStartCheckout(interval);
  if (interval === "month" || interval === "year" || interval === "quarter") countCheckout(interval, r.ok);
  return r;
}

/** Payment funnel (lib/app/pro-funnel.ts): the click, and whether Stripe gave a payment page. After the response, so it never delays a payment. */
function countCheckout(plan: ProPlan, ok: boolean) {
  try {
    after(() => writeCheckout(plan, ok));
  } catch {
    /* outside a request (tests): nothing to count */
  }
}

async function writeCheckout(plan: ProPlan, ok: boolean) {
  const l = (await currentAccess().catch(() => null))?.account?.locale ?? "en";
  await Promise.all([recordProEvent(checkoutEvent("click", plan), l), recordProEvent(checkoutEvent(ok ? "open" : "fail", plan), l)]);
}

async function runStartCheckout(interval: "month" | "year" | "quarter"): Promise<{ ok: true; url: string } | { ok: false; error: "signed_out" | "closed" | "already" | "full" | "no_price" | "stripe" }> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (interval !== "month" && interval !== "year" && interval !== "quarter") return { ok: false, error: "no_price" };
  // Offered PRO may move to a real subscription at any time; Stripe then takes precedence (APP-122 §5).
  if (ent.paid && !ent.granted && ent.plan !== "TRIAL") return { ok: false, error: "already" };
  const [{ billingReady }, { priceForAccount }] = await Promise.all([import("@/lib/app/stripe-app"), import("@/lib/pro/account-price")]);
  const [{ getAppStripe }, { absoluteUrl }, { appLocale, appPath }, { groupPriceFor }, { reconcileCheckout }] = await Promise.all([
    import("@/lib/app/stripe-app"), import("@/lib/site"), import("@/lib/app/copy"), import("@/lib/pro/waitlist"), import("@/lib/app/checkout-reconcile"),
  ]);
  const stripe = getAppStripe();
  if (!stripe) return { ok: false, error: "closed" };
  const l = appLocale(account.locale);
  try {
    const group = await priceForAccount(account);
    const { ready, prices } = await billingReady(group.price);
    if (!ready) return { ok: false, error: "closed" };
    // The quarter exists only with Onda B (45 € every 3 months).
    if (interval === "quarter" && !group.ondaB) return { ok: false, error: "no_price" };
    const price = interval === "year" ? prices.year : interval === "quarter" ? prices.quarter ?? null : prices.month;
    if (!price) return { ok: false, error: "no_price" };
    if (account.checkoutRef) {
      const previous = await reconcileCheckout(account, stripe, new Date(), true, group.forfeited && !!account.founderWindowEndsAt, interval);
      if (previous.kind === "open") return { ok: true, url: previous.url };
      if (previous.kind === "pending") return { ok: false, error: "stripe" };
      if (previous.kind === "paid") return { ok: false, error: "already" };
    }

    const ref = randomUUID();
    const hold = await seatTransaction(async (tx, now, settings) => {
      const fresh = await tx.academyLearner.findUnique({ where: { id: account.id } });
      if (!fresh || fresh.deletedAt) return { error: "signed_out" } as const;
      if (fresh.checkoutRef) return { error: "stripe" } as const;
      const plan = effectivePlan(fresh, now);
      if (plan !== "FREE" && plan !== "TRIAL") return { error: "already" } as const;

      const current = await groupPriceFor(fresh, now, settings.trialEmailsEnabled, tx);
      if (current.closing || current.wave !== group.wave || current.reservationId !== group.reservationId || current.forfeited !== group.forfeited) return { error: "stripe" } as const;
      const occupied = await occupiedSeats(tx, now, settings.trialEmailsEnabled);
      if (!occupied.has(fresh.id) && occupied.size >= settings.seatCap) return { error: "full" } as const;

      // Stripe requires at least 30 minutes for expires_at. The cron closes any
      // remaining open session at the founder deadline before releasing the price.
      const started = Math.ceil(now.getTime() / 1000);
      const deadline = settings.trialEmailsEnabled && !current.forfeited ? fresh.founderWindowEndsAt : null;
      const deadlineSeconds = deadline ? Math.ceil(deadline.getTime() / 1000) : Infinity;
      const expiresAt = Math.min(started + 35 * 60, Math.max(started + 31 * 60, deadlineSeconds));
      const end = new Date(expiresAt * 1000);
      const reviewAt = deadline && deadline < end ? deadline : end;
      const claimed = await tx.academyLearner.updateMany({
        where: { id: fresh.id, deletedAt: null, checkoutRef: null, plan: fresh.plan, trialEndsAt: fresh.trialEndsAt, founderWindowEndsAt: fresh.founderWindowEndsAt, currentPeriodEnd: fresh.currentPeriodEnd },
        data: { checkoutRef: ref, checkoutReviewAt: end },
      });
      return claimed.count ? { expiresAt, reviewAt, customer: fresh.stripeCustomerId } : { error: "stripe" } as const;
    });
    if (hold.error) return { ok: false, error: hold.error };

    const metadata = { kind: "app", accountId: account.id, group: String(group.wave ?? "normal"), regional: group.regional ? "1" : "0", checkoutRef: ref, founderSeatId: group.reservationId ?? "none" };
    // APP-555 (D4/D5): group-1 founders read on the pay page that the 2nd month is on us (or that the year lasts 13 months).
    const [{ bonusPromised, bonusDeadlineText }, { founderRowFor }, { FOUNDER_COPY, fillFounder }] = await Promise.all([import("@/lib/app/founder-bonus"), import("@/lib/pro/waitlist"), import("@/lib/app/copy-founder")]);
    // Onda B: both founder groups keep the extra month (Pedro 2026-12-13).
    const row = (group.wave === 1 || (group.ondaB && group.wave === 2)) && group.reservationId ? await founderRowFor(account) : null;
    const fb = FOUNDER_COPY[l].bonus;
    const bonusText = row?.id === group.reservationId && bonusPromised(row, account, new Date(), group.ondaB)
      ? fillFounder(fb[interval === "year" ? "checkoutYear" : "checkoutMonth"], { deadline: bonusDeadlineText(account, l, account.timezone, fb.deadlineGeneric) })
      : null;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ...(hold.customer ? { customer: hold.customer } : { customer_email: account.email }),
      client_reference_id: account.id,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: { ...metadata, interval },
      subscription_data: { metadata },
      expires_at: hold.expiresAt,
      allow_promotion_codes: true,
      ...(bonusText ? { custom_text: { submit: { message: bonusText } } } : {}),
      locale: l,
      success_url: absoluteUrl(`${appPath(l, "/billing")}?paid=1`),
      cancel_url: absoluteUrl(appPath(l, "/billing")),
    }, { idempotencyKey: `app-checkout-${ref}` });
    // Never hand out a pay link before its reservation is recorded locally.
    const saved = await appDb().academyLearner.updateMany({
      where: { id: account.id, checkoutRef: ref, deletedAt: null },
      data: { checkoutSessionId: session.id, checkoutReviewAt: hold.reviewAt },
    });
    if (!saved.count || !session.url) return { ok: false, error: "stripe" };
    return { ok: true, url: session.url };
  } catch (e) {
    console.error("[app] checkout failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "stripe" };
  }
}

/** "Manage payment" (APP-043): Stripe customer portal (cancel at period end, change card, invoices). */
export async function openPortal(): Promise<{ ok: true; url: string } | { ok: false; error: "signed_out" | "closed" | "no_customer" | "stripe" }> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!(await getAppSettings()).billingEnabled) return { ok: false, error: "closed" };
  if (!account.stripeCustomerId) return { ok: false, error: "no_customer" };
  const { getAppStripe } = await import("@/lib/app/stripe-app");
  const { absoluteUrl } = await import("@/lib/site");
  const { appLocale, appPath } = await import("@/lib/app/copy");
  const stripe = getAppStripe();
  if (!stripe) return { ok: false, error: "closed" };
  try {
    // The portal configuration of the person's price group: monthly ↔ yearly only inside that group.
    // The configuration follows the price the subscription actually has (not today's IP or list state).
    const [{ PORTAL_CONFIG_BY_MONTH, portalMonthOf }, { stripeTestMode }] = await Promise.all([import("@/lib/app/stripe-app"), import("@/lib/cv/stripe")]);
    let configuration: string | undefined;
    if (!stripeTestMode() && account.stripeSubId) {
      const sub = await stripe.subscriptions.retrieve(account.stripeSubId).catch(() => null);
      const month = portalMonthOf(sub?.items.data[0]?.price);
      configuration = month ? PORTAL_CONFIG_BY_MONTH[month] : undefined;
    }
    const s = await stripe.billingPortal.sessions.create({ customer: account.stripeCustomerId, return_url: absoluteUrl(appPath(appLocale(account.locale), "/billing")), ...(configuration && { configuration }) });
    return { ok: true, url: s.url };
  } catch (e) {
    console.error("[app] portal failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "stripe" };
  }
}

/**
 * Onda B · the 7-day pass: one Stripe payment of 6,90 €, Pro for 7 days, no renewal (Pedro 2026-12-13: "Pro completo"). Only
 * while Onda B is on for the account and payments are on; never for a running subscription. The webhook grants the days.
 */
export async function buyPass(): ReturnType<typeof runBuyPass> {
  const r = await runBuyPass();
  countCheckout("pass", r.ok);
  return r;
}

async function runBuyPass(): Promise<{ ok: true; url: string } | { ok: false; error: "signed_out" | "closed" | "already" | "no_price" | "stripe" }> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const [{ ondaBFor }, { ONDA_B_PRICE }] = await Promise.all([import("@/lib/pro/onda-b-server"), import("@/lib/pro/onda-b")]);
  const b = await ondaBFor(account);
  if (!b.on || !b.settings.billingEnabled) return { ok: false, error: "closed" };
  if (ent.paid && !ent.granted && ent.plan !== "TRIAL") return { ok: false, error: "already" };
  const [{ getAppStripe, getPassPrice }, { absoluteUrl }, { appLocale, appPath }] = await Promise.all([import("@/lib/app/stripe-app"), import("@/lib/site"), import("@/lib/app/copy")]);
  const stripe = getAppStripe();
  if (!stripe) return { ok: false, error: "closed" };
  const l = appLocale(account.locale);
  try {
    const price = await getPassPrice(ONDA_B_PRICE.pass);
    if (!price) return { ok: false, error: "no_price" };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ...(account.stripeCustomerId ? { customer: account.stripeCustomerId } : { customer_email: account.email, customer_creation: "always" as const }),
      client_reference_id: account.id,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata: { kind: "app", pass: "7d", accountId: account.id },
      invoice_creation: { enabled: true },
      locale: l,
      success_url: absoluteUrl(`${appPath(l, "/billing")}?pass=1`),
      cancel_url: absoluteUrl(appPath(l, "/billing")),
    });
    return session.url ? { ok: true, url: session.url } : { ok: false, error: "stripe" };
  } catch (e) {
    console.error("[app] pass checkout failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "stripe" };
  }
}
