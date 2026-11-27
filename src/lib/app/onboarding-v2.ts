import { PROFILE_LIMITS as L } from "./profile-limits";

/**
 * Onboarding v2 rules (APP-533). Pure, shared by the screen and its tests.
 *
 * Steps are 1..5 on screen; the account stores progress as `onboardingStep` 0..5 (5 = finished, only moves forward).
 */
export const ONBOARDING_STEPS = 5;

/**
 * Step to show on load: a valid `?step=` (1..5) wins, but never beyond the furthest step the person reached
 * (stored progress + 1; any step once finished), APP-533 QA M1. Otherwise resume where the person stopped (finished → 1).
 */
export function initialStep(search: string | null | undefined, stored: number): number {
  const valid = Number.isInteger(stored) && stored >= 0;
  const furthest = !valid ? 1 : stored >= ONBOARDING_STEPS ? ONBOARDING_STEPS : stored + 1;
  const raw = search ? new URLSearchParams(search).get("step") : null;
  const n = raw != null && /^\d$/.test(raw) ? Number(raw) : NaN;
  if (n >= 1 && n <= ONBOARDING_STEPS) return Math.min(n, furthest);
  if (!valid || stored >= ONBOARDING_STEPS) return 1;
  return stored + 1;
}

/** Server rule for `setOnboardingStep`: progress moves forward at most two steps at a time (step 1 → 3 is "fill in by hand"). */
export function onboardingStepAllowed(next: number, stored: number): boolean {
  return Number.isInteger(next) && next >= 0 && next <= ONBOARDING_STEPS && next > stored && next <= stored + 2;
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

/** True when the current step has answers not saved yet (Sair then asks before leaving). `languages` = "en:B2|pt:native". */
export function hasAnswers(a: { file: boolean; draft: boolean; roles: string[]; field: string | null; rate: string; hours: string; country: string; languages: string }, initial: { roles: string[]; field: string | null; rate: string; hours: string; country: string; languages: string }): boolean {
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

/** First language of `options` not chosen yet (the new row of "Adicionar língua"); null when all are taken. APP-533 QA I1. */
export function nextFreeLanguage(chosen: string[], options: string[]): string | null {
  const taken = new Set(chosen.map((c) => c.toLowerCase()));
  return options.find((o) => !taken.has(o.toLowerCase())) ?? null;
}

/** Index of the first row that repeats an earlier language code, or -1. */
export function duplicateLanguageIndex(rows: { code: string }[]): number {
  const seen = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const k = rows[i]!.code.toLowerCase();
    if (seen.has(k)) return i;
    seen.add(k);
  }
  return -1;
}
