"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { getAppStripe } from "@/lib/app/stripe-app";
import { ondaCFor } from "@/lib/app/onda-c-server";
import { isPauseMonths, pauseEnd } from "@/lib/app/onda-c";

export type PauseError = "signed_out" | "closed" | "not_active" | "invalid" | "stripe";

/**
 * Onda C · pause the SOJI Pro subscription 1–3 months instead of cancelling (poll 13/12). Stripe pause_collection with
 * behavior "void": no invoices are charged while paused and it resumes by itself on `resumes_at` at the same price. The
 * account mirrors the date at once (the webhook confirms it); Pro is off and the data readable while paused.
 */
export async function pauseSubscription(months: number): Promise<{ ok: true; until: string } | { ok: false; error: PauseError }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!(await ondaCFor(account))) return { ok: false, error: "closed" };
  if (!isPauseMonths(months)) return { ok: false, error: "invalid" };
  if (account.plan !== "ACTIVE" || !account.stripeSubId) return { ok: false, error: "not_active" };
  const stripe = getAppStripe();
  if (!stripe) return { ok: false, error: "stripe" };
  const until = pauseEnd(new Date(), months);
  try {
    await stripe.subscriptions.update(account.stripeSubId, { pause_collection: { behavior: "void", resumes_at: Math.floor(until.getTime() / 1000) } });
  } catch {
    return { ok: false, error: "stripe" };
  }
  await appDb().academyLearner.updateMany({ where: { id: account.id, stripeSubId: account.stripeSubId }, data: { pausedUntil: until } });
  return { ok: true, until: until.toISOString() };
}

/** Lift the pause now: Pro comes back and billing continues on the subscription's normal dates. */
export async function resumeSubscription(): Promise<{ ok: true } | { ok: false; error: PauseError }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!account.stripeSubId || !account.pausedUntil) return { ok: false, error: "not_active" };
  const stripe = getAppStripe();
  if (!stripe) return { ok: false, error: "stripe" };
  try {
    // Stripe clears the pause with an empty value.
    await stripe.subscriptions.update(account.stripeSubId, { pause_collection: "" as unknown as null });
  } catch {
    return { ok: false, error: "stripe" };
  }
  await appDb().academyLearner.updateMany({ where: { id: account.id, stripeSubId: account.stripeSubId }, data: { pausedUntil: null } });
  return { ok: true };
}
