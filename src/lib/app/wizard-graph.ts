/**
 * Adaptive profile wizard (APP-546). A declarative graph: sections → steps, each step with an optional `when(answers)`.
 * The screen, the server actions and the tests all read this one file.
 *
 * - The full order (`STEP_IDS`) never changes; a step that does not apply is simply not visible for that person
 *   (e.g. "principal objective" only when more than one objective is picked).
 * - Progress is stored as the id of the furthest completed step (`AcademyLearner.wizardAt`, "done" when finished).
 *   Comparisons use the position in the full order, so changing an answer that hides or shows steps never moves
 *   progress backwards.
 * - The server lets progress move forward by at most two visible steps at a time (the CV "fill in by hand" path skips
 *   one), so the wizard cannot be marked finished by jumping to the end.
 *
 * Part A: sections 1–2. Part B: section 3 "Onde e como" (workplace, remote scope, cities, nationalities, where the
 * person may work, relocation and visas, remote abroad). Part C: section 4 "Experiência" (level and years, skills,
 * education, current situation), 5 "Condições" (minimum pay per kind of work, availability, equipment, company) and 6
 * (accessibility, optional, and the result).
 */
import type { WorkType } from "./profile-wizard";
import { moveReason, type MoveReason, type WizardCity, type WorkplaceKind } from "./wizard-where";

export type WizardAnswers = {
  goals: string[];
  workTypes: WorkType[];
  /** Section 3 answers that decide which of its steps show (absent = not answered yet). */
  workplaces?: WorkplaceKind[];
  cities?: WizardCity[];
  country?: string | null;
  nationalities?: string[];
  workCountries?: string[];
  remoteScope?: string[];
};

export type SectionId = "cv" | "search" | "where" | "experience" | "conditions" | "result";

/**
 * Screens (Lead decision after the QA of 27/11: 12–20 per person). Related questions share a screen without losing
 * any: goals + principal (inline when more than one), work types + principal, languages + country of residence,
 * nationalities + where they may work (+ remote for companies abroad), level + years + education, situation + how long
 * + start + notice period, hours + weekends/nights.
 */
export type StepId =
  | "cv"
  | "goals"
  | "workTypes"
  | "roles"
  | "sectors"
  | "languages"
  | "workplace"
  | "remote"
  | "cities"
  | "workAuth"
  | "move"
  | "seniority"
  | "skills"
  | "situation"
  | "pay"
  | "availability"
  | "equipment"
  | "company"
  | "access"
  | "result";

type StepDef = { id: StepId; section: SectionId; seconds: number; when?: (a: WizardAnswers) => boolean };

/** Hourly-project gear: when hourly projects are wanted (or nothing was picked yet). */
const hourlyOrUnset = (a: WizardAnswers) => a.workTypes.length === 0 || a.workTypes.includes("hourly");
/** Remote questions when remote is among the workplaces, or nothing was picked yet (everyone may work remotely). */
export const remoteOrUnset = (a: WizardAnswers) => !a.workplaces?.length || a.workplaces.includes("REMOTE");
/** Equipment matters for hourly projects and for remote work (APP-546 C). */
const gearMatters = (a: WizardAnswers) => hourlyOrUnset(a) || remoteOrUnset(a);
/** Company size only means something for employers (jobs, part-time, contracts), not for hourly platforms. */
const employerWork = (a: WizardAnswers) => a.workTypes.length === 0 || a.workTypes.some((w) => w !== "hourly");
const officeWanted = (a: WizardAnswers) => !!a.workplaces?.some((w) => w === "HYBRID" || w === "ONSITE");
/** Why the relocation / visa step shows (null = hidden). */
export const moveWhy = (a: WizardAnswers): MoveReason | null =>
  moveReason({ goals: a.goals, cities: a.cities ?? [], country: a.country ?? null, nationalities: a.nationalities ?? [], workCountries: a.workCountries ?? [], remoteScope: a.remoteScope ?? [], remoteWanted: remoteOrUnset(a) });
const moveWanted = (a: WizardAnswers) => moveWhy(a) !== null;
/**
 * Where "remote work for companies abroad as a contractor / through an EOR" is asked: on the relocation step when it
 * shows, else with the work authorisation; never without remote work.
 */
export const remoteAbroadOn = (a: WizardAnswers): "move" | "workAuth" | null => (!remoteOrUnset(a) ? null : moveWanted(a) ? "move" : "workAuth");

export const STEPS: readonly StepDef[] = [
  { id: "cv", section: "cv", seconds: 60 },
  { id: "goals", section: "search", seconds: 15 },
  { id: "workTypes", section: "search", seconds: 15 },
  { id: "roles", section: "search", seconds: 30 },
  { id: "sectors", section: "search", seconds: 25 },
  { id: "languages", section: "where", seconds: 35 },
  { id: "workplace", section: "where", seconds: 10 },
  { id: "remote", section: "where", seconds: 20, when: remoteOrUnset },
  { id: "cities", section: "where", seconds: 30, when: officeWanted },
  { id: "workAuth", section: "where", seconds: 30 },
  { id: "move", section: "where", seconds: 30, when: moveWanted },
  { id: "seniority", section: "experience", seconds: 25 },
  { id: "skills", section: "experience", seconds: 30 },
  { id: "situation", section: "experience", seconds: 30 },
  { id: "pay", section: "conditions", seconds: 30 },
  { id: "availability", section: "conditions", seconds: 20 },
  { id: "equipment", section: "conditions", seconds: 12, when: gearMatters },
  { id: "company", section: "conditions", seconds: 10, when: employerWork },
  { id: "access", section: "result", seconds: 10 },
  { id: "result", section: "result", seconds: 20 },
];
export const SECTIONS: readonly SectionId[] = ["cv", "search", "where", "experience", "conditions", "result"];
export const STEP_IDS: readonly StepId[] = STEPS.map((s) => s.id);
export const DONE = "done" as const;
export type Progress = StepId | typeof DONE | null;

const byId = new Map(STEPS.map((s, i) => [s.id, { ...s, index: i }]));
export const isStepId = (v: unknown): v is StepId => typeof v === "string" && byId.has(v as StepId);
export const sectionOf = (id: StepId): SectionId => byId.get(id)!.section;
/** Position in the full order; "done" is past the end, null (nothing done) is before the start. */
export const ordinal = (p: Progress): number => (p === DONE ? STEPS.length : p == null ? -1 : (byId.get(p)?.index ?? -1));

/** The steps this person sees, in order. */
export function visibleSteps(a: WizardAnswers): StepId[] {
  return STEPS.filter((s) => !s.when || s.when(a)).map((s) => s.id);
}

/** First visible step after `from` (null = the first step); null after the last one. */
export function nextStep(from: StepId | null, a: WizardAnswers): StepId | null {
  const at = from == null ? -1 : ordinal(from);
  return visibleSteps(a).find((id) => ordinal(id) > at) ?? null;
}

/** Last visible step before `from`; null on the first one. */
export function prevStep(from: StepId, a: WizardAnswers): StepId | null {
  const at = ordinal(from);
  const before = visibleSteps(a).filter((id) => ordinal(id) < at);
  return before.length ? before[before.length - 1] : null;
}

/** First visible step of a section (the Perfil "Rever respostas" links open the wizard there). */
export const firstStepOf = (section: SectionId, a: WizardAnswers): StepId | null => visibleSteps(a).find((id) => sectionOf(id) === section) ?? null;

/**
 * The step to show on load: a valid `?step=<id>` wins if it is visible and not beyond the next step after the stored
 * progress (any step once finished). Otherwise resume after the stored progress (finished → the first step).
 */
/** Steps other screens link to directly (APP-553: the visa invite → nationality and work authorisation), open even before
 *  the person's progress reaches them. */
export const DIRECT_STEPS: readonly StepId[] = ["workAuth"];

export function initialStep(search: string | null | undefined, stored: Progress, a: WizardAnswers): StepId {
  const vis = visibleSteps(a);
  const resume = stored === DONE ? vis[0] : (nextStep(stored, a) ?? vis[vis.length - 1]);
  const raw = search ? new URLSearchParams(search).get("step") : null;
  if (raw && isStepId(raw) && vis.includes(raw) && DIRECT_STEPS.includes(raw)) return raw;
  if (raw && isStepId(raw) && vis.includes(raw)) {
    const furthest = stored === DONE ? vis[vis.length - 1] : resume;
    if (ordinal(raw) <= ordinal(furthest)) return raw;
  }
  return resume;
}

/**
 * Server rule for saving progress: forward only (in the full order), at most two visible steps past the stored
 * progress. `target` may be "done" once the result step is within reach.
 */
export function progressAllowed(target: unknown, stored: Progress, a: WizardAnswers): boolean {
  if (target !== DONE && !isStepId(target)) return false;
  const t = ordinal(target as Progress);
  const s = ordinal(stored);
  if (t <= s) return false;
  const vis = visibleSteps(a).map(ordinal);
  if (target !== DONE && !vis.includes(t)) return false;
  // "done" counts as one step past the last visible one.
  const between = vis.filter((o) => o > s && o <= t).length + (target === DONE ? 1 : 0);
  return between >= 1 && between <= 2;
}

/** Section progress for the bar and the "remaining" estimate. */
export function sectionProgress(at: StepId, a: WizardAnswers): { section: number; sections: number; stepInSection: number; stepsInSection: number; remainingMinutes: number } {
  const vis = visibleSteps(a);
  const sec = sectionOf(at);
  const inSec = vis.filter((id) => sectionOf(id) === sec);
  const left = vis.filter((id) => ordinal(id) >= ordinal(at));
  const seconds = left.reduce((n, id) => n + byId.get(id)!.seconds, 0);
  return {
    section: SECTIONS.indexOf(sec) + 1,
    sections: SECTIONS.length,
    stepInSection: inSec.indexOf(at) + 1,
    stepsInSection: inSec.length,
    remainingMinutes: Math.ceil(seconds / 60),
  };
}

/** Completed and total visible steps (Hoje's setup banner: "Configuração: N de M"). */
export function stepsDone(stored: Progress, a: WizardAnswers): { done: number; total: number } {
  const vis = visibleSteps(a);
  if (stored === DONE) return { done: vis.length, total: vis.length };
  const s = ordinal(stored);
  return { done: vis.filter((id) => ordinal(id) <= s).length, total: vis.length };
}

/**
 * Progress of accounts that went through the APP-544 wizard (completed screens 0..10, old order goal · CV · work ·
 * languages · country · availability · rate · experience · equipment · result) and have no `wizardAt` yet.
 */
export function fromLegacyStep(wizardStep: number | null | undefined): Progress {
  const k = wizardStep ?? 0;
  if (k >= 10) return DONE;
  if (k >= 8) return "seniority";
  if (k >= 5) return "languages";
  if (k >= 4) return "sectors";
  if (k >= 3) return "roles";
  if (k >= 1) return "goals";
  return null;
}

/** The stored progress of an account: `wizardAt` when set, else the APP-544 counter. */
/**
 * Step ids that no longer exist (part C replaced experience/rate; the QA merge folded screens together). Each maps to
 * the step whose completion it implies, so accounts saved mid-wizard resume at the screen that now holds their next
 * question (never past an unanswered one).
 */
const RENAMED: Record<string, StepId> = {
  experience: "seniority",
  rate: "pay",
  goalMain: "goals",
  workTypeMain: "workTypes",
  country: "languages",
  nationality: "cities",
  remoteAbroad: "move",
  education: "skills",
};
export const storedProgress = (acc: { wizardAt?: string | null; wizardStep?: number | null }): Progress =>
  acc.wizardAt === DONE ? DONE : isStepId(acc.wizardAt) ? acc.wizardAt : acc.wizardAt && RENAMED[acc.wizardAt] ? RENAMED[acc.wizardAt] : fromLegacyStep(acc.wizardStep);

/** onboardingStep for the rest of the App (weekly e-mail ≥ 4, Hoje banner < 5): roles → 3, languages + country → 4, done → 5. Never lowers it. */
export function legacyOnboarding(progress: Progress, current: number): number {
  const o = ordinal(progress);
  const mapped = progress === DONE ? 5 : o >= ordinal("languages") ? 4 : o >= ordinal("roles") ? 3 : 0;
  return Math.max(current, mapped);
}
