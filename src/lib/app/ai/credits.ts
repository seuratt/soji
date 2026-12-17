import { lisbonDay } from "@/lib/app/weekly/core";
import { PRO_CREDITS, type ProPeriod } from "@/lib/pro/onda-b";

/**
 * AI credits (Pedro's poll, 2026-12-13). Pure: no database, no clock of its own. Every AI kind costs credits instead of "1 use":
 *
 * - Costs: full preparation (tailored CV + message, JobPrep kind null/FULL) 3 · CV only (AiCvRequest REVIEW, LANGUAGE, CREATE) 2 ·
 *   message only (JobPrep MESSAGE) 1 · cover letter (JobPrep LETTER) 1. A FAILED item never costs anything (it is simply not
 *   counted), and a free regeneration (JobPrep.freeRegen) costs 0.
 * - Plan allowance (`PLAN_CREDITS`): free plan (Onda B `freePrep`) and the old free week (`trialLimited`) 3 credits ONE-TIME
 *   (period "free": every counted item ever made counts); the 7-day pass 10 credits for the pass window (period "pass", one
 *   allowance per pass grant); Pro (paid or offered) 40 a month counted from the BILLING DATE (Pedro, 2026-12-14): monthly steps
 *   from the subscription's current period start (BillingState.periodStart; quarter/year plans step monthly inside their period);
 *   without a subscription (offered Pro) the calendar month in Lisbon time. A pass still running when Pro starts keeps its leftover
 *   credits on top of the 40 until the pass ends (`bonus`).
 * - Pro credits by billing period (Pedro, 2026-12-15): monthly 40, every 3 months 50 a month, yearly 60 a month
 *   (`PRO_CREDITS` in onda-b.ts). The period comes from the stored Stripe subscription (`billingPeriodOf`); offered Pro without
 *   a subscription counts as monthly (40). The allowance is read live, so a change of plan applies to the current month.
 * - Extra credits (packs and rewards), used only after the plan allowance: a JOB_PREP pack unit = 3 credits, a CV_REVIEW pack unit
 *   = 2 credits (same prices, no new Stripe prices); a gamification JOB_PREP reward unit = 3 (only while the reward switch is on and
 *   not in the free week). A future AI_CREDIT grant counts 1 per unit.
 * - Spending extras is logged in ProCredit with ref = the item id. New rows: kind "AI_CREDIT", qty = -credits taken from extras
 *   (a 3-credit preparation with 1 plan credit left logs -2). Old rows stay readable: JOB_PREP -1 = 3 credits, CV_REVIEW -1 = 2.
 *   A spend only counts while its item counts (QUEUED/RUNNING/CLAIMED/READY): a FAILED item gives its extra credits back.
 *   Spends of items inside the current period are capped by how far the period really went past its allowance, so when a
 *   plan-paid item of the same period fails later, the freed plan credits cover the extra-paid one and the extras come back.
 */
// SEARCH: the Avi's web search outside our base (SPEC_AVI_AGENTE 2026-12-17), 2 for every plan, Pro included; an AviSearch row
// counts while QUEUED/RUNNING/DONE, so a technical failure or fewer than 3 good matches (FAILED/REFUNDED) gives the 2 back.
export const CREDIT_COST = { FULL: 3, MESSAGE: 1, LETTER: 1, REVIEW: 2, LANGUAGE: 2, CREATE: 2, SEARCH: 2 } as const;
export type CreditCostKind = keyof typeof CREDIT_COST;
/** `pro` is the monthly plan's (and offered Pro's) 40; quarter/year subscriptions get `PRO_CREDITS[period]`. */
export const PLAN_CREDITS = { free: 3, pass: 10, pro: PRO_CREDITS.month } as const;
export { PRO_CREDITS, type ProPeriod };
/** Credits per ProCredit unit, by kind (old pack units convert at the same price). */
export const UNIT_CREDITS: Record<string, number> = { JOB_PREP: 3, CV_REVIEW: 2, AI_CREDIT: 1 };
/** ProCredit kinds that hold AI credits. */
export const CREDIT_KINDS = Object.keys(UNIT_CREDITS);
/** ProCredit kind of a new spend of extra credits (qty = -credits). */
export const SPEND_KIND = "AI_CREDIT";

export type CreditPlan = "none" | "free" | "pass" | "pro";
export type CreditPeriod = "free" | "pass" | "month";

/** Credits one item of this kind costs. JobPrep kind null (or anything unknown) is the full preparation. */
export function creditCost(kind: string | null | undefined): number {
  return kind && kind in CREDIT_COST ? CREDIT_COST[kind as CreditCostKind] : CREDIT_COST.FULL;
}

/** Credits one ProCredit row stands for (positive: granted, negative: spent). Unknown kinds hold no AI credits. */
export const rowCredits = (kind: string, qty: number) => (UNIT_CREDITS[kind] ?? 0) * qty;

/** Pro credits a month for a billing period (null/unknown: monthly, 40). */
export const proCredits = (period: ProPeriod | null | undefined): number => PRO_CREDITS[period ?? "month"] ?? PRO_CREDITS.month;

const DAY_MS = 86_400_000;

/**
 * The billing period of a stored subscription (BillingState): cadence MONTHLY/YEARLY from the Stripe price's interval; the
 * Onda B quarter (month × 3) is stored as "OTHER", so any other cadence is told apart by the length of the current period
 * (≥ 300 days a year, ≥ 75 days a quarter). Unknown → month (40), never more than the person paid for.
 */
export function billingPeriodOf(sub: { cadence?: string | null; periodStart?: Date | null; periodEnd?: Date | null } | null | undefined): ProPeriod {
  if (!sub) return "month";
  if (sub.cadence === "YEARLY") return "year";
  if (sub.cadence === "MONTHLY") return "month";
  if (sub.cadence === "QUARTERLY" || sub.cadence === "QUARTER") return "quarter";
  if (sub.periodStart && sub.periodEnd) {
    const days = (sub.periodEnd.getTime() - sub.periodStart.getTime()) / DAY_MS;
    if (days >= 300) return "year";
    if (days >= 75) return "quarter";
  }
  return "month";
}

/** The plan that pays: none (no AI), free (one-time 3), pass (10 per pass), pro (40/50/60 a month by billing period). */
export function creditPlanOf(
  ent: { paid: boolean; trialLimited: boolean; freePrep?: boolean; readOnly?: boolean },
  passActive: boolean,
): CreditPlan {
  if (!ent.paid) return "none";
  if (ent.freePrep || ent.trialLimited) return "free";
  return passActive ? "pass" : "pro";
}

/** Lisbon midnight that starts the day `ymd` ("YYYY-MM-DD"), as an instant (Lisbon is UTC+0 or UTC+1). */
export function lisbonMidnight(ymd: string): Date {
  const utc = new Date(`${ymd}T00:00:00Z`);
  const summer = new Date(utc.getTime() - 3_600_000);
  return lisbonDay(summer) === ymd ? summer : utc;
}

/** "YYYY-MM-01" of the Lisbon month `now` is in, and of the next one. */
export function lisbonMonth(now: Date): { start: string; next: string } {
  const [y, m] = lisbonDay(now).split("-").map(Number) as [number, number];
  const pad = (n: number) => String(n).padStart(2, "0");
  return { start: `${y}-${pad(m)}-01`, next: m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01` };
}

export type CreditWindow = {
  period: CreditPeriod;
  /** Items created at or after this instant count (null: every item ever, the one-time free allowance). */
  from: Date | null;
  /** Items created before this instant count (the pass end), else null. */
  to: Date | null;
  /** Lisbon day the plan allowance comes back ("month": 1st of next month) or ends ("pass": the pass's last instant's day); null for "free". */
  resetsOn: string | null;
};

/** `anchor` moved by `k` months, keeping its time of day; the day is clamped to the month's length (31 Jan + 1 = 28/29 Feb). */
export function addMonths(anchor: Date, k: number): Date {
  const y = anchor.getUTCFullYear();
  const m = anchor.getUTCMonth() + k;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(anchor.getUTCDate(), last), anchor.getUTCHours(), anchor.getUTCMinutes(), anchor.getUTCSeconds(), anchor.getUTCMilliseconds()));
}

/** The monthly step of a billing anchor that holds `now`: [start, next). */
export function billingMonth(anchor: Date, now: Date): { start: Date; next: Date } {
  let k = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + (now.getUTCMonth() - anchor.getUTCMonth());
  while (k > 0 && addMonths(anchor, k).getTime() > now.getTime()) k--;
  if (k < 0) k = 0;
  return { start: addMonths(anchor, k), next: addMonths(anchor, k + 1) };
}

/** The window whose counted items use the plan allowance. `billingAnchor`: start of the subscription's current period (Pro only). */
export function creditWindow(
  plan: CreditPlan,
  now: Date,
  pass: { startsAt: Date; endsAt: Date } | null = null,
  billingAnchor: Date | null = null,
): CreditWindow {
  if (plan === "pro" && billingAnchor) {
    const b = billingMonth(billingAnchor, now);
    return { period: "month", from: b.start, to: null, resetsOn: lisbonDay(b.next) };
  }
  if (plan === "pro") {
    const m = lisbonMonth(now);
    return { period: "month", from: lisbonMidnight(m.start), to: null, resetsOn: m.next };
  }
  if (plan === "pass" && pass) return { period: "pass", from: pass.startsAt, to: pass.endsAt, resetsOn: lisbonDay(pass.endsAt) };
  return { period: plan === "pass" ? "pass" : "free", from: null, to: null, resetsOn: null };
}

export const inWindow = (w: Pick<CreditWindow, "from" | "to">, at: Date) =>
  (!w.from || at.getTime() >= w.from.getTime()) && (!w.to || at.getTime() < w.to.getTime());

export type CreditInputs = {
  plan: CreditPlan;
  /** Credits of counted (not FAILED, not free-regeneration) items in the window. */
  spent: number;
  /** Extra credits granted (packs, rewards that count), in credits. */
  extraGranted: number;
  /** Extra credits spent on counted items OUTSIDE the window. */
  extraSpentBefore: number;
  /** Extra credits spent on counted items INSIDE the window. */
  extraSpentInWindow: number;
  /** Whether extras may be used at all (false: no AI on this plan). */
  extrasUsable?: boolean;
  /** Plan credits added on top of the allowance (a pass's leftover while it still runs under Pro). */
  bonus?: number;
  /** Pro only: the subscription's billing period (month 40, quarter 50, year 60 a month); default month. */
  proPeriod?: ProPeriod | null;
};

export type CreditAllowance = {
  /** Plan allowance of the period. */
  limit: number;
  /** Plan credits used in the period. */
  used: number;
  /** Plan credits left + extra credits left. */
  left: number;
  /** Plan credits left (taken first). */
  planLeft: number;
  /** Extra (pack/reward) credits left. */
  extra: number;
};

/** The allowance: plan credits first, then extras. Never negative. */
export function creditsAllowance(i: CreditInputs): CreditAllowance {
  const base = i.plan === "none" ? 0 : i.plan === "pro" ? proCredits(i.proPeriod) : PLAN_CREDITS[i.plan];
  const limit = i.plan === "none" ? 0 : base + Math.max(0, i.bonus ?? 0);
  const spent = Math.max(0, i.spent);
  const over = Math.max(0, spent - limit);
  const covered = Math.min(Math.max(0, i.extraSpentInWindow), over);
  const used = Math.min(limit, spent - covered);
  const planLeft = Math.max(0, limit - used);
  const usable = i.extrasUsable ?? i.plan !== "none";
  const extra = usable ? Math.max(0, i.extraGranted - Math.max(0, i.extraSpentBefore) - covered) : 0;
  return { limit, used, left: planLeft + extra, planLeft, extra };
}

/**
 * Who pays an item of `cost`: plan credits first, the rest from extras. `ok` is false when what is left is less than the cost
 * (a 3-credit preparation is refused with 2 left).
 */
export function chargeCredits(a: Pick<CreditAllowance, "left" | "planLeft">, cost: number): { ok: boolean; fromPlan: number; fromExtra: number } {
  if (cost <= 0) return { ok: true, fromPlan: 0, fromExtra: 0 };
  if (a.left < cost) return { ok: false, fromPlan: 0, fromExtra: 0 };
  const fromPlan = Math.min(a.planLeft, cost);
  return { ok: true, fromPlan, fromExtra: cost - fromPlan };
}

/** Costs the UI shows next to the counter ("esta preparação usa 3"). */
export const CREDIT_COSTS_FOR_UI = { full: CREDIT_COST.FULL, message: CREDIT_COST.MESSAGE, letter: CREDIT_COST.LETTER, cv: CREDIT_COST.REVIEW, search: CREDIT_COST.SEARCH } as const;
export type CreditCosts = typeof CREDIT_COSTS_FOR_UI;
