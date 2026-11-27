/**
 * APP-546 B · "Onde e como": workplace, remote scope and time zones, cities and distance, nationalities, where the person
 * may already work, relocation and visas, remote work for companies abroad. Pure rules shared by the wizard screen, the
 * server actions, Vagas (eligibility and ordering) and the tests.
 *
 * Where each answer is used:
 * - workplaces → eligibility (a role whose only workplaces the person ruled out goes to the end, with the reason);
 * - remoteScope → remote roles open only to other regions go after the others (hint "só para …");
 * - tzRange → a role that states a time zone too far from the person's own gets a hint;
 * - cities + maxDistanceKm → hybrid / on-site offices away from those cities get a hint (distance needs a known city);
 * - nationalities + workCountries (+ country of residence) → where the person may work: office roles elsewhere go to the
 *   end unless they would move there; EU citizens are offered the whole EU;
 * - relocate + relocateCountries → office roles in those countries stay eligible; relocateWhen → Hoje line for "abroad";
 * - visaNeed → with "sponsor", roles that say they do not sponsor go to the end and unknown sponsorship is a hint;
 * - remoteAbroad → remote roles restricted to countries the person cannot work in are a hint instead of the end of the list.
 */
import { WORKPLACES, type WorkplaceKind } from "@/lib/jobs/facts";
import { EU27, expandRegions, type ProfilePrefs } from "@/lib/jobs/job-eligibility";
import { findCity } from "@/lib/jobs/cities";

export { WORKPLACES };
export type { WorkplaceKind };
export const REGION_TOKENS = ["EU", "EEA", "SCHENGEN"] as const;
export const TZ_RANGES = ["same", "h3", "h6", "any"] as const;
export const TZ_MAX_HOURS: Record<TzRange, number> = { same: 1, h3: 3, h6: 6, any: Infinity };
export const DISTANCES = [0, 10, 25, 50, 100] as const;
export const RELOCATE = ["no", "countries", "any"] as const;
export const RELOCATE_WHEN = ["now", "m3", "m6", "y1"] as const;
export const VISA_NEED = ["sponsor", "self"] as const;
export const MAX_CITIES = 5;
export const MAX_COUNTRIES = 30;

export type TzRange = (typeof TZ_RANGES)[number];
export type Relocate = (typeof RELOCATE)[number];
export type RelocateWhen = (typeof RELOCATE_WHEN)[number];
export type VisaNeed = (typeof VISA_NEED)[number];
export type WizardCity = { city: string; country: string | null; lat?: number | null; lng?: number | null };

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);
const codeList = (v: unknown, tokens = false): string[] =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z]{2}$/.test(x) || (tokens && (isIn(REGION_TOKENS, x) || x === "WORLDWIDE"))))]
        .map((x) => (x === "WORLDWIDE" ? "worldwide" : x))
        .slice(0, MAX_COUNTRIES)
    : [];

export const asWorkplaces = (v: unknown): WorkplaceKind[] => (Array.isArray(v) ? WORKPLACES.filter((w) => v.includes(w)) : []);
/** Countries (ISO-2), region tokens (EU, EEA, SCHENGEN) or "worldwide". */
export const asScope = (v: unknown): string[] => codeList(v, true);
/** Countries (ISO-2) and region tokens (EU, EEA, SCHENGEN); no "worldwide" (nobody may work everywhere). */
export const asWorkCountries = (v: unknown): string[] => codeList(v, true).filter((x) => x !== "worldwide");
export const asCountries = (v: unknown): string[] => codeList(v, false);
export const asTzRange = (v: unknown): TzRange | null => (isIn(TZ_RANGES, v) ? v : null);
export const asRelocate = (v: unknown): Relocate | null => (isIn(RELOCATE, v) ? v : null);
export const asRelocateWhen = (v: unknown): RelocateWhen | null => (isIn(RELOCATE_WHEN, v) ? v : null);
export const asVisaNeed = (v: unknown): VisaNeed | null => (isIn(VISA_NEED, v) ? v : null);
export const asDistance = (v: unknown): number | null => (typeof v === "number" && (DISTANCES as readonly number[]).includes(v) ? v : null);
export const asCities = (v: unknown): WizardCity[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as { city?: unknown }).city === "string")
        .map((x) => {
          const city = String(x.city).trim().slice(0, 80);
          const country = typeof x.country === "string" && /^[A-Z]{2}$/i.test(x.country) ? x.country.toUpperCase() : null;
          const known = findCity(city, country);
          return { city: known?.name ?? city, country: known?.country ?? country, lat: known?.lat ?? null, lng: known?.lng ?? null };
        })
        .filter((x) => x.city)
        .filter((x, i, a) => a.findIndex((y) => y.city.toLowerCase() === x.city.toLowerCase() && y.country === x.country) === i)
        .slice(0, MAX_CITIES)
    : [];

/** An EU citizen may work in the whole EU (offered as "UE" when they pick a nationality, explained on the screen). */
export const hasEuNationality = (nationalities: string[]) => nationalities.some((c) => EU27.includes(c));

/** Every country the person may already work in: residence, nationalities and the countries/regions they named. */
export function authorisedSet(a: { country?: string | null; nationalities?: string[]; workCountries?: string[] }): Set<string> {
  return expandRegions([...(a.country ? [a.country] : []), ...(a.nationalities ?? []), ...(a.workCountries ?? [])]);
}

/**
 * The relocation / visa step shows when the person wants to work where they cannot yet: goal "abroad", or a chosen city
 * in a country outside their authorisation.
 */
export function needsMoveQuestions(a: { goals: string[]; cities: WizardCity[]; country?: string | null; nationalities: string[]; workCountries: string[] }): boolean {
  if (a.goals.includes("abroad")) return true;
  const auth = authorisedSet(a);
  return a.cities.some((c) => !!c.country && !auth.has(c.country));
}

/** UTC offset (hours) of an IANA time zone right now; null when unknown. */
export function utcOffsetHours(timeZone: string | null | undefined, at = new Date()): number | null {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" }).formatToParts(at);
    const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!m) return name === "GMT" ? 0 : null;
    return (m[1] === "-" ? -1 : 1) * (Number(m[2]) + Number(m[3] ?? 0) / 60);
  } catch {
    return null;
  }
}

export type WhereProfile = {
  country?: string | null;
  workAuth?: unknown;
  workplaces?: unknown;
  remoteScope?: unknown;
  tzRange?: unknown;
  cities?: unknown;
  maxDistanceKm?: unknown;
  nationalities?: unknown;
  workCountries?: unknown;
  relocate?: unknown;
  relocateCountries?: unknown;
  visaNeed?: unknown;
  remoteAbroad?: unknown;
};

/** The matching preferences of a saved profile (APP-547 `jobEligibility`). Nothing answered = nothing restricted. */
export function profilePrefs(p: WhereProfile | null | undefined, timeZone?: string | null): ProfilePrefs {
  if (!p) return {};
  const auth = Array.isArray(p.workAuth) ? p.workAuth.map((w) => (w && typeof w === "object" ? String((w as { country?: unknown }).country ?? "") : "")).filter(Boolean) : [];
  const nat = asCountries(p.nationalities);
  const work = [...new Set([...(p.country ? [String(p.country).toUpperCase()] : []), ...nat, ...asWorkCountries(p.workCountries), ...auth.map((x) => x.toUpperCase())])];
  const tz = asTzRange(p.tzRange);
  const reloc = asRelocate(p.relocate);
  return {
    workplaces: asWorkplaces(p.workplaces),
    // Without any answer about where they may work, nothing is ruled out (unknown ≠ not eligible).
    workCountries: work,
    relocate: reloc ?? undefined,
    relocateCountries: asCountries(p.relocateCountries),
    needsSponsorship: asVisaNeed(p.visaNeed) === "sponsor",
    remoteAbroad: p.remoteAbroad === true,
    remoteScope: asScope(p.remoteScope),
    cities: asCities(p.cities),
    maxDistanceKm: asDistance(p.maxDistanceKm),
    tzOffsetHours: utcOffsetHours(timeZone),
    tzMaxDiffHours: tz ? TZ_MAX_HOURS[tz] : null,
  };
}
