import { AI_ROLES, REMOTE_ROLES, ROLE_TYPES, WORK_LANGUAGES, WORLDWIDE, isTargetField, type TargetField } from "@/lib/cv/constants";
import { areaRoleSlugs, asAreas } from "./profile-profession";
import { parsePrefs, type CvPrefs } from "@/lib/cv/prefs";

/**
 * Profile → the matching engine's inputs (APP-060/080). The engine (src/lib/cv/match.ts) is the same one the CV Review uses;
 * the app never re-implements matching. Returns null when the profile lacks what the engine needs (at least one target role).
 */
export type ProfileForMatch = {
  targetRoles: unknown;
  targetField: string | null;
  country: string | null;
  workAuth: unknown;
  languages: unknown;
  hoursPerWeek: number | null;
  minHourlyUsd: number | null;
  /** APP-550: the profession and the secondary areas add matching role types (other functions the person fits). */
  profession?: string | null;
  secondaryAreas?: unknown;
};

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function profileToPrefs(p: ProfileForMatch): { prefs: CvPrefs; targetField: TargetField } | null {
  const roles = [...new Set([...arr<string>(p.targetRoles), ...areaRoleSlugs([p.profession, ...asAreas(p.secondaryAreas).flatMap((a) => [a.label, a.en])])])];
  const ai = roles.some((r) => (AI_ROLES as readonly string[]).includes(r));
  const remote = roles.some((r) => (REMOTE_ROLES as readonly string[]).includes(r));
  const goal = ai && remote ? "both" : ai ? "ai_training" : remote ? "remote_general" : null;
  const countries = [...new Set([p.country, ...arr<{ country: string }>(p.workAuth).map((w) => w.country)].filter((c): c is string => !!c))];
  const langs = arr<{ code: string; level: string }>(p.languages);
  const en = langs.find((l) => l.code === "en");
  const englishLevel = !en ? null : ["native", "C2", "C1"].includes(en.level) ? "fluent" : ["B2", "B1"].includes(en.level) ? "good" : "basic";
  const h = p.hoursPerWeek;
  const hoursBand = h == null ? null : h < 10 ? "lt10" : h < 20 ? "10_20" : h < 40 ? "20_40" : "40p";
  const r = p.minHourlyUsd;
  const payFloorBand = r == null ? null : r >= 35 ? "35" : r >= 20 ? "20" : r >= 10 ? "10" : "any";
  const prefs = parsePrefs({
    goal,
    roleTypes: roles,
    countries: countries.length ? countries : [WORLDWIDE],
    languages: [...new Set(langs.map((l) => ((WORK_LANGUAGES as readonly string[]).includes(l.code) ? l.code : "other")))],
    englishLevel,
    hoursBand,
    jobTypes: [],
    platformExperience: null,
    payFloorBand,
    // APP-551 B1: the roles the profession and the areas open (design, software…) and the chosen ones all count; the
    // public form's limit of 3 dropped Pedro's design / software roles and every Tech design job with them.
  }, { maxRoles: ROLE_TYPES.length });
  if (!prefs) return null;
  return { prefs, targetField: p.targetField && isTargetField(p.targetField) ? p.targetField : "other_expert" };
}
