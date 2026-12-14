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
/** Active applications (not rejected, no reply or withdrawn) the free plan can track (Pedro, 2026-11-25). */
export const FREE_ACTIVE_APPLICATIONS = 15;
/** Statuses that no longer count as active on the free plan. */
export const CLOSED_APPLICATION_STATUSES = ["REJECTED", "NO_REPLY", "WITHDRAWN"];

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
  /** APP-136: end of the latest offered PRO access (or the revocation instant). Optional so older callers keep working. */
  proGrantEndsAt?: Date | null;
  /** Onda C: subscription paused (Stripe pause_collection) until this instant. Optional so older callers keep working. */
  pausedUntil?: Date | null;
};

const PAID: ReadonlySet<Plan> = new Set(["TRIAL", "ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]);
/** Plans that come from a real Stripe subscription. They take precedence over offered access (APP-122 §5). */
const STRIPE_PAID: ReadonlySet<Plan> = new Set(["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]);

/** Offered PRO is on until the exact end instant, with no grace (APP-122 §5 "Após o fim"). */
export const grantActive = (a: Pick<AccountLike, "proGrantEndsAt"> | null, now: Date) =>
  !!a?.proGrantEndsAt && now.getTime() < a.proGrantEndsAt.getTime();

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
  /** Onda C: the subscription is paused (no charges, Pro off, data readable) until `pausedUntil`. */
  paused?: boolean;
  pausedUntil?: Date | null;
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
  /** Access comes from an offered PRO (APP-136), not from Stripe or the free week. No invoice, never counted as paying. */
  granted: boolean;
  grantEndsAt: Date | null;
  can: (feature: Feature, mode: Mode) => boolean;
  /**
   * Onda B · a free account's one AI preparation (set only by prepEntFor, for the AI preparation paths): `paid` and
   * `trialLimited` are then true there, and bought pack credits count after the free one.
   */
  freePrep?: boolean;
};

export const monthKey = (now: Date) => now.toISOString().slice(0, 7);

export function cvChecksUsedThisMonth(a: Pick<AccountLike, "cvChecksMonth" | "cvChecksUsed">, now: Date) {
  return a.cvChecksMonth === monthKey(now) ? a.cvChecksUsed : 0;
}

export function getEntitlement(a: AccountLike | null, now: Date): Entitlement {
  const plan = a ? effectivePlan(a, now) : "FREE";
  // A live Stripe subscription wins; otherwise an offered PRO gives the base PRO (no trial limits, no PRO+).
  const granted = !STRIPE_PAID.has(plan) && grantActive(a, now);
  // Onda C: a paused subscription is not paid while the pause lasts; the data stays readable.
  const paused = plan === "ACTIVE" && !!a?.pausedUntil && now.getTime() < a.pausedUntil.getTime();
  const paid = (PAID.has(plan) && !paused) || granted;
  const trial = plan === "TRIAL" && !granted;
  // After a paid period, a free week or an offered PRO: data stays readable (D7, APP-122 §5).
  const readOnly = !paid && (paused || !!a?.trialUsedAt || !!a?.proGrantEndsAt);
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
        // Lead decision 7 (APP-557/558, 02/12): the free week's one AI preparation may be spent on any AI kind, improve and
        // translate included; the one pool (APP-559) is the limit. FREE does not get it.
        return paid;
      case "applications":
        // Pedro 2026-11-25 (audit): every plan tracks applications; the free plan up to 15 active (applicationRoom).
        return true;
      case "cvVersions":
        // CV Studio (Pedro 14/12): every plan writes and edits its CVs, no limit but the technical cap of 20. The AI stays
        // behind cvAi.
        return true;
      case "weeklyMatch":
      case "finance":
        return mode === "view" ? paid || readOnly : paid;
    }
  };

  return {
    plan, paid, readOnly, trialLimited: trial, aiTrialBlocked: false, cvChecksLeft,
    plus: STRIPE_PAID.has(plan) && !paused && a?.tier === "PRO_PLUS", granted, grantEndsAt: granted ? a!.proGrantEndsAt! : null, can,
    paused, pausedUntil: paused ? a!.pausedUntil! : null,
  };
}

/** Room for one more application: paid plans always; the free plan while fewer than 15 are active. */
export const applicationRoom = (ent: Pick<Entitlement, "paid">, activeCount: number) => ent.paid || activeCount < FREE_ACTIVE_APPLICATIONS;
