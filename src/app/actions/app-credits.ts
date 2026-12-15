"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { prepEntFor } from "@/lib/pro/onda-b-server";
import { aiCreditState, creditsView } from "@/lib/app/ai/quota";
import type { CreditCosts, CreditPeriod } from "@/lib/app/ai/credits";

export type AiCredits = {
  /** Plan credits left + pack/reward credits left. */
  left: number;
  /** Plan allowance of the period (free 3 once, pass 10, Pro 40/50/60 a month on the monthly/3-month/yearly plan). */
  limit: number;
  /** "free": one-time; "pass": the 7-day pass window; "month": monthly from the billing date (calendar month without a subscription). */
  period: CreditPeriod;
  /** "YYYY-MM-DD" (Lisbon): month → when the monthly allowance comes back; pass → the day the pass ends; free → null. */
  resetsOn: string | null;
  /** Credits per kind: full preparation 3, message 1, cover letter 1, CV review/translation/create 2. */
  costs: CreditCosts;
};

/** AI credits of the signed-in account for the shell counter and menu (null when signed out). */
export async function getAiCredits(): Promise<AiCredits | null> {
  const { account, ent: base } = await currentAccess();
  if (!account) return null;
  // Onda B: a free account's one-time credits are resolved the same way as on the preparation paths.
  const ent = await prepEntFor(account, base);
  const v = creditsView(await aiCreditState(account.id, ent, new Date()));
  return { left: v.left, limit: v.limit, period: v.period, resetsOn: v.resetsOn, costs: v.costs };
}
