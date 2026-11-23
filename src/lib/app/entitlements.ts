import { asPlan, type Plan } from "./account";

/**
 * Who may see or change what in the SOJI App (spec §5, ticket APP-017). Pure: no database, no clock of its own.
 * Server actions and route handlers must go through `can()` (see entitlements-server.ts) — never through UI state.
 *
 * Paid plans: TRIAL, ACTIVE, PAST_DUE (Stripe is still retrying), CANCELED_UNTIL_END (paid period not over).
 * FREE after a paid period ("downgraded") keeps the data read-only (D7); a never-paid FREE account sees locked previews.
 */
export const FEATURES = ["profile", "applications", "alerts", "weeklyMatch", "cvVersions", "academy", "finance", "aiTools", "cvCheck", "calculator", "cvAi", "reminders"] as const;
export type Feature = (typeof FEATURES)[number];
export type Mode = "view" | "edit";

/** Free CV checks per calendar month (UTC) on the free plan (decision: 3/month). */
export const FREE_CV_CHECKS_PER_MONTH = 3;
/** Margin after a paid period ends before access is cut, in case a webhook arrives late (not used for the free week). */
export const WEBHOOK_GRACE_MS = 2 * 86_400_000;

export type AccountLike = {
  plan: string;
  trialEndsAt: Date | null;
  trialUsedAt: Date | null;
  currentPeriodEnd: Date | null;
  cvChecksMonth: string | null;
  cvChecksUsed: number;
  /** PRO | PRO_PLUS (spec 2026-11-18 §10). Optional so older callers and tests keep working. */
  tier?: string | null;
};

const PAID: ReadonlySet<Plan> = new Set(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]);

/** The plan that really applies now: a paid state whose dates are long past reads as FREE (the webhook is the normal path). */
export function effectivePlan(a: Pick<AccountLike, "plan" | "trialEndsAt" | "currentPeriodEnd">, now: Date): Plan {
  const plan = asPlan(a.plan);
  const past = (d: Date | null) => !!d && now.getTime() > d.getTime() + WEBHOOK_GRACE_MS;
  // The free week is ours (no webhook involved), so it ends on the minute: the 3-day founder window that follows is read-only
  // (spec 2026-11-19 DEC-13). The grace stays for paid periods, where a late Stripe webhook must not cut access.
  if (plan === "TRIAL" && !!a.trialEndsAt && now.getTime() >= a.trialEndsAt.getTime()) return "FREE";
  if ((plan === "CANCELED_UNTIL_END" || plan === "PAST_DUE" || plan === "ACTIVE") && past(a.currentPeriodEnd)) return "FREE";
  return plan;
}

export type Entitlement = {
  plan: Plan;
  paid: boolean;
  /** FREE but was on a paid plan before: data stays visible, nothing can be changed (D7). */
  readOnly: boolean;
  /** Trial: weekly Market Match gives CV + message for the first job only (R5). */
  trialLimited: boolean;
  /** Trial: CV AI review / other language are shown but switched off until the person subscribes (spec CV IA §1.1). */
  aiTrialBlocked: boolean;
  cvChecksLeft: number | "unlimited";
  /** Pro+ (one human review a month) while the plan is paid. */
  plus: boolean;
  can: (feature: Feature, mode: Mode) => boolean;
};

export const monthKey = (now: Date) => now.toISOString().slice(0, 7);

export function cvChecksUsedThisMonth(a: Pick<AccountLike, "cvChecksMonth" | "cvChecksUsed">, now: Date) {
  return a.cvChecksMonth === monthKey(now) ? a.cvChecksUsed : 0;
}

export function getEntitlement(a: AccountLike | null, now: Date): Entitlement {
  const plan = a ? effectivePlan(a, now) : "FREE";
  const paid = PAID.has(plan);
  const readOnly = !paid && !!a?.trialUsedAt;
  const used = a ? cvChecksUsedThisMonth(a, now) : 0;
  const cvChecksLeft = paid ? "unlimited" : Math.max(0, FREE_CV_CHECKS_PER_MONTH - used);

  const can = (feature: Feature, mode: Mode): boolean => {
    if (!a) return false;
    switch (feature) {
      case "calculator":
        return true;
      case "cvCheck":
        return mode === "view" || paid || (cvChecksLeft as number) > 0;
      case "profile":
        // Everyone sees their profile; only paid plans edit the full professional profile (basic fields are in settings).
        return mode === "view" || paid;
      case "alerts":
      case "aiTools":
      case "academy":
        // Downgraded: alerts are switched off, AI tools and the included course are closed (the certificate stays valid).
        return paid;
      case "reminders":
        // Reminders and calendar (spec 2026-11-12; owner 2026-11-12: open in the free week too). A downgraded account reads its list.
        return mode === "view" ? paid || readOnly : paid;
      case "cvAi":
        // Fully paid only (spec CV IA §4.1): ACTIVE, PAST_DUE, CANCELED_UNTIL_END. TRIAL sees the buttons switched off; FREE does not get it.
        return mode === "view" ? paid : paid && plan !== "TRIAL";
      case "applications":
      case "weeklyMatch":
      case "cvVersions":
      case "finance":
        return mode === "view" ? paid || readOnly : paid;
    }
  };

  return { plan, paid, readOnly, trialLimited: plan === "TRIAL", aiTrialBlocked: plan === "TRIAL", cvChecksLeft, plus: paid && plan !== "TRIAL" && a?.tier === "PRO_PLUS", can };
}
