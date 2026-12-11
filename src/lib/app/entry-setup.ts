import { TITLE_MAX_LEN } from "./profile-wizard";

/**
 * Job-entry setup (funnel wave 0, F1.1): accounts that signed up from a job page land on that role with an empty profile.
 * The job panel then asks two things (country of residence, target role or current title) and the CV, instead of sending
 * the person to the 20-step wizard. Pure rules shared by the page, the panel and the tests.
 */
export type EntryProfileLike = {
  country?: string | null;
  targetRoles?: unknown;
  targetTitles?: unknown;
  profession?: string | null;
} | null;

const listed = (v: unknown) => Array.isArray(v) && v.length > 0;

/** The profile has nothing the matching can use: no country, no role, no title, no profession. */
export function profileIsEmpty(p: EntryProfileLike): boolean {
  if (!p) return true;
  return !(p.country ?? "").trim() && !listed(p.targetRoles) && !listed(p.targetTitles) && !(p.profession ?? "").trim();
}

/** Whether the job panel for `jobSlug` shows the "prepare this application" step. */
export function needsEntrySetup(a: { entryJobSlug?: string | null; jobSlug: string; profile: EntryProfileLike }): boolean {
  return !!a.entryJobSlug && a.entryJobSlug === a.jobSlug && profileIsEmpty(a.profile);
}

/** The typed title as it is saved (same cap as the wizard's titles); null when there is nothing to save. */
export function cleanEntryTitle(raw: string): string | null {
  const t = raw.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX_LEN).trim();
  return t.length >= 2 ? t : null;
}

export type EntryAnswers = { country: string; title: string };
export type EntryErrors = { country?: true; title?: true };

/** The two answers are required before the CV step; `country` must be one of the offered ISO-2 codes. */
export function validateEntryAnswers(a: EntryAnswers, validCountries: ReadonlySet<string>): EntryErrors {
  const e: EntryErrors = {};
  if (!validCountries.has(a.country.toUpperCase())) e.country = true;
  if (!cleanEntryTitle(a.title)) e.title = true;
  return e;
}
