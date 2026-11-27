/**
 * Profile wizard after sign-up (APP-544). Pure rules shared by the screen, the server actions and their tests.
 *
 * Ten screens: 1 goal · 2 CV · 3 kind of work · 4 languages · 5 country · 6 hours + start · 7 minimum rate ·
 * 8 experience · 9 equipment · 10 result (real match count). Progress is stored as `wizardStep` 0..10 (completed
 * screens; 10 = finished, only moves forward). `onboardingStep` (0..5) is kept in step for the rest of the App
 * (weekly e-mail needs ≥ 4, Hoje's setup banner < 5): see `legacyOnboardingStep`.
 *
 * Every answer is used somewhere (GlobalWork's quiz asks 25 questions it never uses; we don't):
 * goal + start → Hoje status line and "candidata-te esta semana" task; experience + equipment → job panel hints;
 * all of them shown in Perfil › O que procuras.
 */
export const WIZARD_STEPS = 10;

export const GOALS = ["extra", "fulltime", "switch", "explore"] as const;
export const START_WHEN = ["now", "month", "later"] as const;
export const EXPERIENCE = ["lt1", "y1_3", "y3_5", "y5p"] as const;
export const EQUIPMENT = ["laptop", "internet", "headset", "webcam"] as const;
export type Goal = (typeof GOALS)[number];
export type StartWhen = (typeof START_WHEN)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type Equipment = (typeof EQUIPMENT)[number];

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
export const asGoal = (v: unknown): Goal | null => (isIn(GOALS, v) ? v : null);
export const asStart = (v: unknown): StartWhen | null => (isIn(START_WHEN, v) ? v : null);
export const asExperience = (v: unknown): Experience | null => (isIn(EXPERIENCE, v) ? v : null);
export const asEquipment = (v: unknown): Equipment[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is Equipment => isIn(EQUIPMENT, x)))] : []);

/**
 * Screen to show on load: a valid `?step=` (1..10) wins, but never beyond the furthest screen reached (stored + 1;
 * any screen once finished). Otherwise resume where the person stopped (finished → 1).
 */
export function initialWizardStep(search: string | null | undefined, stored: number): number {
  const valid = Number.isInteger(stored) && stored >= 0;
  const furthest = !valid ? 1 : stored >= WIZARD_STEPS ? WIZARD_STEPS : stored + 1;
  const raw = search ? new URLSearchParams(search).get("step") : null;
  const n = raw != null && /^\d{1,2}$/.test(raw) ? Number(raw) : NaN;
  if (n >= 1 && n <= WIZARD_STEPS) return Math.min(n, furthest);
  if (!valid || stored >= WIZARD_STEPS) return 1;
  return stored + 1;
}

/** Server rule for `setWizardStep`: forward only, at most two screens at a time (CV "fill in by hand" skips nothing extra). */
export function wizardStepAllowed(next: number, stored: number): boolean {
  return Number.isInteger(next) && next >= 1 && next <= WIZARD_STEPS && next > stored && next <= stored + 2;
}

/** onboardingStep that matches the wizard progress: roles saved → 3, languages + country → 4, finished → 5. Never lowers it. */
export function legacyOnboardingStep(wizard: number, current: number): number {
  const mapped = wizard >= WIZARD_STEPS ? 5 : wizard >= 5 ? 4 : wizard >= 3 ? 3 : 0;
  return Math.max(current, mapped);
}

/** "Finished" for Hoje and the shell: the wizard or the older five-step onboarding. */
export const setupDone = (a: { wizardStep?: number | null; onboardingStep: number }) => (a.wizardStep ?? 0) >= WIZARD_STEPS || a.onboardingStep >= 5;

export type ProfileHint = { kind: Equipment } | { kind: "years"; asks: number; have: Experience };

const EQUIP_PATTERNS: Record<Equipment, RegExp> = {
  headset: /\b(head ?set|headphones?|microphone|micro|auscultadores|auriculares|micr[oó]fono|microfone)\b/i,
  webcam: /\b(web ?cam|camera on|c[aâ]mara|câmera)\b/i,
  laptop: /\b(laptop|desktop computer|own computer|personal computer|port[aá]til|computador|ordenador)\b/i,
  internet: /\b(stable internet|reliable internet|high[- ]speed internet|internet est[aá]vel|conex[aã]o est[aá]vel|internet estable|conexi[oó]n estable)\b/i,
};
/** Top of each bucket: a posting asking for more than this is a real gap ("1 to 3 years" covers a "2+ years" ask). */
const MAX_YEARS: Record<Experience, number> = { lt1: 0, y1_3: 3, y3_5: 5, y5p: Infinity };

/**
 * Hints for the job panel (APP-544): what the posting asks that the person said they don't have. Only from the posting's
 * own words; nothing when the person skipped the question (no answer = no claim), so it never invents a gap.
 */
export function profileHints(text: string, p: { experience: Experience | null; equipment: Equipment[] | null }): ProfileHint[] {
  const out: ProfileHint[] = [];
  if (p.equipment && p.equipment.length > 0) {
    for (const k of EQUIPMENT) if (!p.equipment.includes(k) && EQUIP_PATTERNS[k].test(text)) out.push({ kind: k });
  }
  if (p.experience) {
    const m = text.match(/\b(\d{1,2})\s*\+?\s*(?:years?|yrs|anos|años)\b/i);
    const asks = m ? Number(m[1]) : 0;
    if (asks > 0 && asks <= 30 && asks > MAX_YEARS[p.experience]) out.push({ kind: "years", asks, have: p.experience });
  }
  return out;
}

/** Equipment the person said they have, when they answered (null = not answered: no hints). */
export const equipmentAnswer = (v: unknown): Equipment[] | null => (Array.isArray(v) ? asEquipment(v) : null);

/**
 * Hoje (APP-544): a line that follows the person's goal, and whether to suggest applying this week. `appliedThisWeek`
 * counts applications moved to Candidatada in the last 7 days; "now" asks for 3.
 */
export function todayNudge(goal: Goal | null, start: StartWhen | null, appliedThisWeek: number): { line: Goal | "now" | null; applyTask: boolean; target: number } {
  const target = 3;
  const applyTask = start === "now" && appliedThisWeek < target;
  return { line: start === "now" ? "now" : goal, applyTask, target };
}
