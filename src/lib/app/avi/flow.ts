import { GOALS, ROLE_TYPES, rolesForGoal, type Goal, type RoleType } from "@/lib/cv/constants";
import { COUNTRY_CODES } from "@/lib/cv/countries";

/**
 * Avi · fase 1 "Primeiro voo" (Pedro 2026-12-15, docs/AVI_FASE1_PRIMEIRO_VOO.md): the public, mascot-led onboarding.
 * Pure parts only (steps, the browser draft, the mission's combo): the screen, the public action and the import use them.
 */

export const AVI_STEPS = ["hello", "promise", "goal", "roles", "country", "why", "weekly", "count", "offer", "mission", "ceremony", "ignite", "account"] as const;
export type AviStep = (typeof AVI_STEPS)[number];

/** The questions the progress bar counts ("6 perguntas"): goal, roles, country, why, weekly + the mission. */
export const AVI_QUESTION_STEPS: readonly AviStep[] = ["goal", "roles", "country", "why", "weekly", "mission"];

export const AVI_WHY = ["first_job", "change_area", "earn_more", "remote", "move_abroad", "extra_income"] as const;
export type AviWhy = (typeof AVI_WHY)[number];

/** Weekly application goal choices, Duolingo-style names (Calma / Regular / Intensa / A todo o gás). */
export const AVI_WEEKLY = [3, 5, 10, 15] as const;
export type AviWeekly = (typeof AVI_WEEKLY)[number];

export const AVI_MISSION_SIZE = 5;

export type AviDraft = {
  v: 1;
  goal: Goal | null;
  roles: RoleType[];
  country: string | null;
  why: AviWhy[];
  weekly: AviWeekly | null;
  /** Mission answers: job slug → interested or not. */
  picks: Record<string, boolean>;
  /** "Quero experimentar" on the first Pro offer. */
  wantsPro: boolean;
  /** The mission finished and the day was "lit" (visual only until there is an account). */
  ignited: boolean;
  startedAt: number;
};

export const emptyDraft = (now = Date.now()): AviDraft => ({ v: 1, goal: null, roles: [], country: null, why: [], weekly: null, picks: {}, wantsPro: false, ignited: false, startedAt: now });

const SLUG = /^[a-z0-9][a-z0-9-]{0,190}$/;

/** A draft read back from the browser (or sent to the server): anything unknown is dropped, never trusted. */
export function parseDraft(raw: unknown): AviDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1) return null;
  const goal = (GOALS as readonly string[]).includes(r.goal as string) ? (r.goal as Goal) : null;
  const roles = Array.isArray(r.roles) ? [...new Set(r.roles.filter((x): x is RoleType => (ROLE_TYPES as readonly string[]).includes(x as string)))] : [];
  const country = typeof r.country === "string" && (COUNTRY_CODES as readonly string[]).includes(r.country.toUpperCase()) ? r.country.toUpperCase() : null;
  const why = Array.isArray(r.why) ? [...new Set(r.why.filter((x): x is AviWhy => (AVI_WHY as readonly string[]).includes(x as string)))] : [];
  const weekly = (AVI_WEEKLY as readonly number[]).includes(r.weekly as number) ? (r.weekly as AviWeekly) : null;
  const picks: Record<string, boolean> = {};
  if (r.picks && typeof r.picks === "object") {
    for (const [k, val] of Object.entries(r.picks as Record<string, unknown>).slice(0, AVI_MISSION_SIZE * 2)) if (SLUG.test(k) && typeof val === "boolean") picks[k] = val;
  }
  const startedAt = typeof r.startedAt === "number" && Number.isFinite(r.startedAt) ? r.startedAt : Date.now();
  return { v: 1, goal, roles, country, why, weekly, picks, wantsPro: r.wantsPro === true, ignited: r.ignited === true, startedAt };
}

/** Slugs the person marked "Interessa", in the order answered. */
export const interestedSlugs = (d: Pick<AviDraft, "picks">) => Object.entries(d.picks).filter(([, v]) => v).map(([k]) => k);

/** Something worth importing: at least the roles (the rest is optional). */
export const draftWorthImporting = (d: AviDraft | null): d is AviDraft => !!d && d.roles.length > 0;

/** Roles offered for the chosen goal (same rule as the wizard's step 2). */
export const rolesFor = (goal: Goal | null) => rolesForGoal(goal);

/** The step after `s`; questions are never skipped, the offer and the account are their own steps. */
export function nextStep(s: AviStep): AviStep {
  const i = AVI_STEPS.indexOf(s);
  return AVI_STEPS[Math.min(i + 1, AVI_STEPS.length - 1)]!;
}
export function prevStep(s: AviStep): AviStep {
  const i = AVI_STEPS.indexOf(s);
  return AVI_STEPS[Math.max(i - 1, 0)]!;
}

/** Can the person leave this step yet (the "Continuar" button)? */
export function stepReady(s: AviStep, d: AviDraft, missionSize: number): boolean {
  switch (s) {
    case "goal":
      return !!d.goal;
    case "roles":
      return d.roles.length > 0;
    case "country":
      return !!d.country;
    case "why":
      return d.why.length > 0;
    case "weekly":
      return d.weekly != null;
    case "mission":
      return missionSize > 0 && Object.keys(d.picks).length >= missionSize;
    case "ignite":
      return d.ignited;
    default:
      return true;
  }
}

/** Progress bar: how many of the six questions are behind the current step (1-based for the bar). */
export function questionProgress(s: AviStep): number {
  const at = AVI_STEPS.indexOf(s);
  return AVI_QUESTION_STEPS.filter((q) => AVI_STEPS.indexOf(q) < at).length + (AVI_QUESTION_STEPS.includes(s) ? 1 : 0);
}

/**
 * The mission's combo, Duolingo-style: every answer in a row keeps it going (there is no wrong answer when choosing jobs,
 * so the combo rewards rhythm: an answer within `windowMs` of the previous one). Returns the combo after each answer.
 */
export function comboAfter(times: number[], windowMs = 20_000): number {
  let c = 0;
  for (let i = 0; i < times.length; i++) c = i > 0 && times[i]! - times[i - 1]! <= windowMs ? c + 1 : 1;
  return c;
}

/** Mission jobs: newest public roles in the chosen roles' categories, one per company first, then the rest. */
export function pickMissionJobs<J extends { slug: string; company: string; categories: string[] }>(jobs: J[], cats: Set<string>, n = AVI_MISSION_SIZE): { count: number; jobs: J[] } {
  const fit = jobs.filter((j) => j.categories.some((c) => cats.has(c)));
  const seen = new Set<string>();
  const first: J[] = [];
  const rest: J[] = [];
  for (const j of fit) (seen.has(j.company) ? rest : (seen.add(j.company), first)).push(j);
  return { count: fit.length, jobs: [...first, ...rest].slice(0, n) };
}

export const DRAFT_STORAGE_KEY = "soji:avi:draft";

/** Browser-only helpers; every call tolerates a missing or full storage. */
export function readDraft(): AviDraft | null {
  try {
    const s = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return s ? parseDraft(JSON.parse(s)) : null;
  } catch {
    return null;
  }
}
export function writeDraft(d: AviDraft) {
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(d));
  } catch {
    /* private mode or full: the flow still works for this visit */
  }
}
export function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}
