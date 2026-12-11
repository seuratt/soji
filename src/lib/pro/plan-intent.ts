/**
 * Plan chosen on /pro before the account exists (Pedro 2026-12-11, /pro v3): the yearly card links to
 * `/app/register?src=pro_yearly&plan=yearly`. The sign-up keeps that choice in a first-party cookie (no account column:
 * the account is created after the e-mail is confirmed, on the same browser), and the Plan page lists the yearly
 * option first while the cookie or `?plan=yearly` says so. Nothing is charged by this: it only orders the choices.
 */
export const PLAN_INTENT_COOKIE = "soji_plan";
export const PLAN_INTENT_MAX_AGE = 60 * 60 * 24 * 30;

export type PlanIntent = "year" | "month";

/** "yearly" / "year" / "annual" → year, "monthly" / "month" → month, anything else → null. */
export function parsePlanIntent(v: unknown): PlanIntent | null {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  if (s === "yearly" || s === "year" || s === "annual") return "year";
  if (s === "monthly" || s === "month") return "month";
  return null;
}
