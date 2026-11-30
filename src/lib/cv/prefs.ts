import { isCountry } from "./countries";
import { ENGLISH_LEVELS, GOALS, HOURS_BANDS, JOB_TYPES, PAY_FLOORS, PLATFORM_EXPERIENCE, WORK_LANGUAGES, WORLDWIDE, rolesForGoal, type Goal, type RoleType } from "./constants";

/** Wizard answers (spec 18.2). Only enums and country codes: never free text, never anything about nationality or visas. */
export type CvPrefs = {
  goal: Goal;
  roleTypes: RoleType[];
  /** ISO codes, or ["WW"] for anywhere. */
  countries: string[];
  languages: (typeof WORK_LANGUAGES)[number][];
  englishLevel: (typeof ENGLISH_LEVELS)[number] | null;
  hoursBand: (typeof HOURS_BANDS)[number] | null;
  jobTypes: (typeof JOB_TYPES)[number][];
  platformExperience: (typeof PLATFORM_EXPERIENCE)[number] | null;
  payFloorBand: (typeof PAY_FLOORS)[number] | null;
};

const one = <T extends readonly string[]>(list: T, v: unknown): T[number] | null => ((list as readonly string[]).includes(String(v ?? "")) ? (String(v) as T[number]) : null);
const many = <T extends readonly string[]>(list: T, v: unknown, max: number): T[number][] =>
  [...new Set((Array.isArray(v) ? v : String(v ?? "").split(",")).map(String).filter((x) => (list as readonly string[]).includes(x)))].slice(0, max) as T[number][];

/**
 * Parses wizard answers from a form or stored JSON. Unknown values are dropped (never an error).
 * Returns null when the person skipped the questions: no goal, or no role, or no country.
 */
export function parsePrefs(input: Record<string, unknown> | null | undefined, opts: { maxRoles?: number } = {}): CvPrefs | null {
  if (!input) return null;
  const goal = one(GOALS, input.goal);
  if (!goal) return null;
  // The public form offers 3 role types; the App passes every role its profile opens (APP-551 B1, `maxRoles`).
  const roleTypes = many(rolesForGoal(goal), input.roleTypes, opts.maxRoles ?? 3);
  const rawCountries = (Array.isArray(input.countries) ? input.countries : String(input.countries ?? "").split(",")).map((c) => String(c).toUpperCase());
  const countries = rawCountries.includes(WORLDWIDE) ? [WORLDWIDE] : [...new Set(rawCountries.filter(isCountry))].slice(0, 5);
  if (roleTypes.length === 0 || countries.length === 0) return null;
  return {
    goal,
    roleTypes,
    countries,
    languages: many(WORK_LANGUAGES, input.languages, 8),
    englishLevel: one(ENGLISH_LEVELS, input.englishLevel),
    hoursBand: one(HOURS_BANDS, input.hoursBand),
    jobTypes: many(JOB_TYPES, input.jobTypes, 3),
    platformExperience: one(PLATFORM_EXPERIENCE, input.platformExperience),
    payFloorBand: one(PAY_FLOORS, input.payFloorBand),
  };
}

/** Reads the wizard fields of a FormData (multi-value fields arrive as repeated keys). */
export function prefsFromForm(fd: FormData): CvPrefs | null {
  return parsePrefs({
    goal: fd.get("goal"),
    roleTypes: fd.getAll("roleTypes"),
    countries: fd.getAll("countries"),
    languages: fd.getAll("languages"),
    englishLevel: fd.get("englishLevel"),
    hoursBand: fd.get("hoursBand"),
    jobTypes: fd.getAll("jobTypes"),
    platformExperience: fd.get("platformExperience"),
    payFloorBand: fd.get("payFloorBand"),
  });
}
