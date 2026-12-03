import type { Plan } from "./account";

/**
 * SOJI Pro subscription ↔ account plan (APP-041). Pure: no Stripe client, no database.
 * Stripe statuses: active, trialing, past_due, unpaid, canceled, incomplete, incomplete_expired, paused.
 */
export type SubLike = { status: string; cancel_at_period_end: boolean; current_period_end: number | null; cancel_at?: number | null };

/**
 * The subscription ends at the end of the current period: either flag form. Stripe can express a scheduled cancel as
 * `cancel_at` at the period end instead of `cancel_at_period_end` (seen in the sandbox after moving trial_end, APP-555).
 */
export const endsAtPeriodEnd = (s: Pick<SubLike, "cancel_at_period_end" | "current_period_end" | "cancel_at">) =>
  s.cancel_at_period_end || (!!s.cancel_at && (!s.current_period_end || s.cancel_at <= s.current_period_end + 1));

export function planFromSubscription(s: SubLike): Plan {
  switch (s.status) {
    case "active":
    case "trialing":
      return endsAtPeriodEnd(s) ? "CANCELED_UNTIL_END" : "ACTIVE";
    case "past_due":
    case "unpaid":
      return "PAST_DUE";
    default:
      // canceled, incomplete (first payment not done), incomplete_expired, paused: no paid access.
      return "FREE";
  }
}

/**
 * Which SubEvent a plan change writes (history kept for the legal period). Money is recorded separately by invoices
 * (PAID with the amount, PAYMENT_FAILED), so the admin revenue sum never counts a subscription twice.
 */
export function subEventFor(before: Plan, after: Plan): string | null {
  if (before === after) return null;
  if (after === "ACTIVE") return before === "CANCELED_UNTIL_END" || before === "PAST_DUE" ? "REACTIVATED" : "SUBSCRIBED";
  if (after === "PAST_DUE") return "PAST_DUE";
  if (after === "CANCELED_UNTIL_END") return "CANCELED";
  if (after === "FREE") return "ENDED";
  return null;
}

/** Period end from a subscription: new API versions keep it on the item; older ones on the subscription. */
export function periodEnd(sub: { items?: { data?: { current_period_end?: number | null }[] }; current_period_end?: number | null }): number | null {
  return sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? null;
}
