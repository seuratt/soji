import { PROFILE_LIMITS as L } from "./profile-limits";

/**
 * Onboarding v2 rules (APP-533). Pure, shared by the screen and its tests.
 *
 * Steps are 1..5 on screen; the account stores progress as `onboardingStep` 0..5 (5 = finished, only moves forward).
 */
export const ONBOARDING_STEPS = 5;

/** Step to show on load: a valid `?step=` (1..5) wins; otherwise resume where the person stopped (finished → 1). */
export function initialStep(search: string | null | undefined, stored: number): number {
  const raw = search ? new URLSearchParams(search).get("step") : null;
  const n = raw != null && /^\d$/.test(raw) ? Number(raw) : NaN;
  if (n >= 1 && n <= ONBOARDING_STEPS) return n;
  if (!Number.isInteger(stored) || stored < 0 || stored >= ONBOARDING_STEPS) return 1;
  return stored + 1;
}

export type PrefsErrors = Partial<Record<"minHourlyUsd" | "hoursPerWeek", "rate" | "hours" | "integer">>;

/**
 * Step 3 numbers, as typed. Empty = not answered (allowed: every step can be skipped). The server stores whole USD and
 * whole hours, so decimals are refused here with the same limits as the profile schema (PROFILE_LIMITS).
 */
export function parsePrefsNumbers(rate: string, hours: string): { minHourlyUsd: number | null; hoursPerWeek: number | null; errors: PrefsErrors } {
  const errors: PrefsErrors = {};
  const num = (s: string) => {
    const t = s.trim().replace(/\s/g, "");
    if (t === "") return { v: null as number | null, ok: true, int: true };
    if (!/^\d+$/.test(t)) return { v: null, ok: false, int: /^\d+[.,]\d+$/.test(t) ? false : true };
    return { v: Number(t), ok: true, int: true };
  };
  const r = num(rate);
  const h = num(hours);
  let minHourlyUsd: number | null = null;
  let hoursPerWeek: number | null = null;
  if (!r.ok) errors.minHourlyUsd = r.int ? "rate" : "integer";
  else if (r.v != null && (r.v < 0 || r.v > L.rateMax)) errors.minHourlyUsd = "rate";
  else minHourlyUsd = r.v;
  if (!h.ok) errors.hoursPerWeek = h.int ? "hours" : "integer";
  else if (h.v != null && (h.v < L.hoursMin || h.v > L.hoursMax)) errors.hoursPerWeek = "hours";
  else hoursPerWeek = h.v;
  return { minHourlyUsd, hoursPerWeek, errors };
}

/** True when something was answered in this session (Sair then asks before leaving). */
export function hasAnswers(a: { file: boolean; draft: boolean; roles: string[]; field: string | null; rate: string; hours: string; country: string; languages: number }, initial: { roles: string[]; field: string | null; rate: string; hours: string; country: string; languages: number }): boolean {
  return (
    a.file ||
    a.draft ||
    a.roles.join("|") !== initial.roles.join("|") ||
    a.field !== initial.field ||
    a.rate !== initial.rate ||
    a.hours !== initial.hours ||
    a.country !== initial.country ||
    a.languages !== initial.languages
  );
}
