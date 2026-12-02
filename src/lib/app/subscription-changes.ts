import { createHash } from "node:crypto";
import { endsAtPeriodEnd } from "./billing";
import type Stripe from "stripe";
import { z } from "zod";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import { syncSubscription } from "./billing-sync";
import { appDb } from "./db";
import { getAppStripe, MONTH_OF_YEAR } from "./stripe-app";

/**
 * APP-147 · Subscription changes by the billing team, through Stripe only (decision 2026-11-24, DECISIONS.md):
 *   TO_YEARLY      now, prorated: pays the yearly price minus the unused part of the month; the year starts today.
 *   TO_MONTHLY     at the end of the paid year (subscription schedule), no credits or partial refunds.
 *   CANCEL_AT_END  at the end of the paid period, reversible until then (UNDO_CANCEL). No immediate cancellation here.
 * The price stays inside the person's group (founder, regional), so founder conditions survive a cadence change.
 * Every change shows its consequence first (preview), is checked against the state the operator saw (a portal change
 * meanwhile makes it STALE and resyncs), and uses one Stripe idempotency key so a retry never charges twice.
 */
export const CHANGE_KINDS = ["TO_YEARLY", "TO_MONTHLY", "CANCEL_AT_END", "UNDO_CANCEL"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ChangeRefusal = "no_subscription" | "unavailable" | "not_monthly" | "not_yearly" | "cancel_pending" | "not_cancelling" | "pending_change" | "past_due" | "no_price";

type StripeLike = Pick<Stripe, "subscriptions" | "subscriptionSchedules" | "invoices" | "prices">;
const YEAR_OF_MONTH = Object.fromEntries(Object.entries(MONTH_OF_YEAR).map(([y, m]) => [m, Number(y)])) as Record<number, number>;

function current(sub: Stripe.Subscription) {
  const item = sub.items.data[0]!;
  const price = item.price;
  return {
    itemId: item.id, priceId: price.id, amount: price.unit_amount ?? 0, interval: price.recurring?.interval ?? null,
    product: typeof price.product === "string" ? price.product : price.product.id,
    periodEnd: item.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end ?? null,
    schedule: typeof sub.schedule === "string" ? sub.schedule : sub.schedule?.id ?? null,
  };
}
/** What the operator saw; any portal or webhook change in between makes the request stale. */
export const fingerprint = (sub: Stripe.Subscription) => {
  const c = current(sub);
  return [sub.id, sub.status, c.priceId, cancelPending(sub) ? "cancel" : "keep", c.schedule ?? "-"].join("|");
};

/** The other cadence of the same group: 19 ↔ 190, 9 ↔ 90 (regional), 29 ↔ 290, from the same product. */
async function samePairPrice(stripe: StripeLike, c: ReturnType<typeof current>, to: "month" | "year") {
  const amount = to === "year" ? YEAR_OF_MONTH[c.amount] : MONTH_OF_YEAR[c.amount];
  if (!amount) return null;
  const list = await stripe.prices.list({ product: c.product, active: true, type: "recurring", limit: 100 });
  return list.data.filter((p) => p.recurring?.interval === to && p.recurring.interval_count === 1 && p.unit_amount === amount && p.currency === "eur")
    .sort((a, b) => b.created - a.created)[0] ?? null;
}

/**
 * A cancel is scheduled in either form Stripe uses: cancel_at_period_end, or cancel_at at the period end (what Stripe keeps after
 * the founder free month is removed, APP-555 round 2).
 */
const cancelPending = (sub: Stripe.Subscription) =>
  endsAtPeriodEnd({ cancel_at_period_end: sub.cancel_at_period_end, cancel_at: sub.cancel_at, current_period_end: sub.items.data[0]?.current_period_end ?? null });

function refusal(kind: ChangeKind, sub: Stripe.Subscription): ChangeRefusal | null {
  const c = current(sub);
  if (!["active", "trialing", "past_due"].includes(sub.status)) return "unavailable";
  if (kind === "UNDO_CANCEL") return cancelPending(sub) ? null : "not_cancelling";
  if (c.schedule) return "pending_change";
  if (kind === "CANCEL_AT_END") return cancelPending(sub) ? "cancel_pending" : null;
  if (cancelPending(sub)) return "cancel_pending";
  if (sub.status === "past_due") return "past_due";
  if (kind === "TO_YEARLY") return c.interval === "month" ? null : "not_monthly";
  return c.interval === "year" ? null : "not_yearly";
}

async function load(accountId: string) {
  const account = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { id: true, stripeSubId: true, stripeCustomerId: true, deletedAt: true } });
  if (!account || account.deletedAt || !account.stripeSubId) return null;
  return account as typeof account & { stripeSubId: string };
}

export type ChangePreview =
  | { ok: false; kind: ChangeKind; refusal: ChangeRefusal }
  | { ok: true; kind: ChangeKind; fingerprint: string; prorationDate: number; fromAmount: number; toAmount: number | null; interval: string | null;
      amountDueCents: number | null; currency: string; effectiveAt: string | null };

/** The consequence shown before confirming. For TO_YEARLY the amount due comes from Stripe's own invoice preview. */
export async function previewSubscriptionChange(accountId: string, kind: ChangeKind, stripe: StripeLike | null = getAppStripe()): Promise<ChangePreview> {
  await requireAppAdmin("billing:write");
  const account = await load(accountId);
  if (!account || !stripe) return { ok: false, kind, refusal: "no_subscription" };
  const sub = await stripe.subscriptions.retrieve(account.stripeSubId);
  const blocked = refusal(kind, sub);
  if (blocked) return { ok: false, kind, refusal: blocked };
  const c = current(sub);
  const prorationDate = Math.floor(Date.now() / 1000);
  const target = kind === "TO_YEARLY" || kind === "TO_MONTHLY" ? await samePairPrice(stripe, c, kind === "TO_YEARLY" ? "year" : "month") : null;
  if ((kind === "TO_YEARLY" || kind === "TO_MONTHLY") && !target) return { ok: false, kind, refusal: "no_price" };
  let amountDueCents: number | null = null;
  if (kind === "TO_YEARLY") {
    const invoice = await stripe.invoices.createPreview({
      customer: typeof sub.customer === "string" ? sub.customer : sub.customer.id, subscription: sub.id,
      subscription_details: { items: [{ id: c.itemId, price: target!.id }], proration_behavior: "always_invoice", proration_date: prorationDate },
    });
    amountDueCents = invoice.amount_due;
  }
  return {
    ok: true, kind, fingerprint: fingerprint(sub), prorationDate, fromAmount: c.amount, toAmount: target?.unit_amount ?? null, interval: c.interval,
    amountDueCents, currency: "EUR",
    effectiveAt: kind === "TO_YEARLY" ? new Date(prorationDate * 1000).toISOString() : c.periodEnd ? new Date(c.periodEnd * 1000).toISOString() : null,
  };
}

const applyInput = z.object({
  accountId: z.string().min(1).max(191), kind: z.enum(CHANGE_KINDS), reason: z.string().trim().min(3).max(200),
  ticket: z.string().trim().max(191).optional().transform((v) => v || null),
  fingerprint: z.string().min(5).max(400), prorationDate: z.coerce.number().int().positive(),
});
export type ApplyOutcome = "confirmed" | "unknown" | "failed" | "stale" | "invalid" | ChangeRefusal;

/** No answer from Stripe (network, timeout, 5xx): the operation may or may not exist; the same key settles it on retry. */
const noAnswer = (e: unknown) => {
  const t = (e as { type?: string; statusCode?: number })?.type;
  return t === "StripeConnectionError" || t === "StripeAPIError" || ((e as { statusCode?: number })?.statusCode ?? 0) >= 500;
};

export async function applySubscriptionChange(raw: unknown, stripe: StripeLike | null = getAppStripe()): Promise<ApplyOutcome> {
  const access = await requireAppAdmin("billing:write");
  const parsed = applyInput.safeParse(raw);
  if (!parsed.success) return "invalid";
  const input = parsed.data;
  const account = await load(input.accountId);
  if (!account || !stripe) return "no_subscription";
  const key = `soji147_${createHash("sha256").update([input.accountId, input.kind, input.fingerprint, input.prorationDate].join("|")).digest("hex").slice(0, 40)}`;

  // One row per intended operation. A repeat (double click, retry after a lost answer) reuses it and the Stripe key.
  const existing = await appDb().subscriptionChange.findUnique({ where: { idempotencyKey: key } });
  if (existing?.state === "CONFIRMED") return "confirmed";
  if (existing && existing.state !== "PENDING") return existing.state === "STALE" ? "stale" : "failed";

  const sub = await stripe.subscriptions.retrieve(account.stripeSubId);
  if (!existing && fingerprint(sub) !== input.fingerprint) {
    // Changed since the preview (portal, webhook, another operator): reconcile, never act on old assumptions.
    await recordChange(access, input, key, sub, null, "STALE", { error: "Stripe changed after the preview" });
    await syncSubscription(sub);
    return "stale";
  }
  const blocked = existing ? null : refusal(input.kind, sub);
  if (blocked) return blocked;
  const c = current(sub);
  const target = input.kind === "TO_YEARLY" || input.kind === "TO_MONTHLY" ? await samePairPrice(stripe, c, input.kind === "TO_YEARLY" ? "year" : "month") : null;
  if ((input.kind === "TO_YEARLY" || input.kind === "TO_MONTHLY") && !target && !existing) return "no_price";
  const row = existing ?? await recordChange(access, input, key, sub, target?.id ?? null, "PENDING", {
    effectiveAt: input.kind === "TO_YEARLY" ? new Date(input.prorationDate * 1000) : c.periodEnd ? new Date(c.periodEnd * 1000) : null,
  }).catch(async (error) => {
    // A simultaneous double submit lost the insert race: continue with the winner's row and the same Stripe key.
    const winner = await appDb().subscriptionChange.findUnique({ where: { idempotencyKey: key } });
    if (!winner) throw error;
    return winner;
  });

  try {
    let updated: Stripe.Subscription;
    let stripeRef: string | null = null;
    if (input.kind === "TO_YEARLY") {
      updated = await stripe.subscriptions.update(sub.id, {
        items: [{ id: c.itemId, price: row.toPriceId! }], proration_behavior: "always_invoice", proration_date: input.prorationDate,
        // If the prorated charge fails, Stripe keeps the monthly plan instead of switching unpaid.
        payment_behavior: "pending_if_incomplete",
      }, { idempotencyKey: key });
      stripeRef = typeof updated.latest_invoice === "string" ? updated.latest_invoice : updated.latest_invoice?.id ?? null;
      if (updated.pending_update) {
        await finish(row.id, "FAILED", { stripeRef, error: "Prorated payment did not go through; the plan stays monthly" });
        return "failed";
      }
    } else if (input.kind === "TO_MONTHLY") {
      const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id }, { idempotencyKey: `${key}_s` });
      const phase = schedule.phases[0]!;
      await stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: "release",
        phases: [
          { items: [{ price: c.priceId, quantity: 1 }], start_date: phase.start_date, end_date: phase.end_date },
          { items: [{ price: row.toPriceId!, quantity: 1 }], duration: { interval: "month", interval_count: 1 } },
        ],
      }, { idempotencyKey: `${key}_u` });
      stripeRef = schedule.id;
      updated = await stripe.subscriptions.retrieve(sub.id);
    } else {
      // Undo clears both forms of a scheduled cancel (cancel_at_period_end, or a cancel_at left by the founder-bonus removal).
      const params = input.kind === "CANCEL_AT_END" ? { cancel_at_period_end: true }
        : sub.cancel_at_period_end ? { cancel_at_period_end: false } : { cancel_at: "" as const };
      updated = await stripe.subscriptions.update(sub.id, params, { idempotencyKey: key });
      // APP-555 (D4): cancelling inside the paid first month takes the founder free month back (the webhook does the same).
      if (input.kind === "CANCEL_AT_END") {
        const { revokeFounderBonus } = await import("./founder-bonus");
        updated = (await revokeFounderBonus(updated, stripe, "cancel").catch((e) => {
          console.error("[app] founder bonus removal after cancel", e instanceof Error ? e.message : e);
          return null;
        })) ?? updated;
      }
    }
    await finish(row.id, "CONFIRMED", { stripeRef });
    // Same path as the webhook (idempotent): the App and the backoffice show the result now, the webhook confirms it.
    // A local sync problem never turns a confirmed Stripe operation into a failure; the webhook repeats the sync.
    await syncSubscription(updated).catch((e) => console.error("[app] sync after subscription change", e instanceof Error ? e.message : e));
    return "confirmed";
  } catch (error) {
    if (noAnswer(error)) {
      await appDb().subscriptionChange.update({ where: { id: row.id }, data: { error: "No answer from Stripe; retrying uses the same key" } });
      return "unknown";
    }
    await finish(row.id, "FAILED", { error: (error instanceof Error ? error.message : String(error)).slice(0, 160) });
    return "failed";
  }
}

async function recordChange(
  access: Awaited<ReturnType<typeof requireAppAdmin>>, input: z.infer<typeof applyInput>, key: string, sub: Stripe.Subscription,
  toPriceId: string | null, state: "PENDING" | "STALE", extra: { effectiveAt?: Date | null; error?: string },
) {
  const row = await appDb().$transaction(async (tx) => {
    const created = await tx.subscriptionChange.create({
      data: {
        accountId: input.accountId, kind: input.kind, subscriptionId: sub.id, fromPriceId: current(sub).priceId, toPriceId,
        expectedState: input.fingerprint, idempotencyKey: key, reason: input.reason, ticketRef: input.ticket,
        operatorEmail: access.actor.email, state, effectiveAt: extra.effectiveAt ?? null, error: extra.error ?? null,
        ...(state === "STALE" ? { finishedAt: new Date() } : {}),
      },
    });
    await recordAppAdminAudit(tx, access, { targetId: input.accountId, action: "SUBSCRIPTION", reason: input.kind, field: state, outcome: state === "STALE" ? "FAILED" : undefined });
    return created;
  });
  await afterAuditedWrite();
  return row;
}

async function finish(id: string, state: "CONFIRMED" | "FAILED", data: { stripeRef?: string | null; error?: string }) {
  await appDb().subscriptionChange.update({ where: { id }, data: { state, stripeRef: data.stripeRef ?? undefined, error: data.error ?? null, finishedAt: new Date() } });
}

export const subscriptionChanges = (accountId: string) =>
  appDb().subscriptionChange.findMany({ where: { accountId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 10 });

/** For tests and the sandbox script: whether the MySQL audit has a receipt for this change. */
export const changeAudited = (accountId: string, kind: ChangeKind) =>
  prisma.adminAccessLog.count({ where: { accountId, action: "SUBSCRIPTION", reason: kind } });
