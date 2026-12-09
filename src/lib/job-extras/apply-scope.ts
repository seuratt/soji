import { canonicalCode, countryCode, describeLocation, placeCountryCodes } from "@/lib/location";
import { readAdRequirements } from "@/lib/app/eligibility";

/**
 * "Can I apply?" on a job page (SEO-11): who a role is open to, as ISO country codes, from the job's own data only.
 * AI jobs read their `location` line (regions such as "Europe" expanded); Tech & Startups and Worldwide roles carry the
 * ISO codes the posting names, or ["worldwide"], or nothing.
 */
export type ApplyScope = { kind: "worldwide" } | { kind: "list"; codes: string[] } | { kind: "unknown" };

const ISO = /^[A-Z]{2}$/;
const uniq = (codes: (string | undefined)[]) => [...new Set(codes.filter((c): c is string => !!c && ISO.test(c)))];

/** AI job (referral listing): from the location line, the same reading the page's "Who can apply" fact uses. */
export function aiScope(job: { location: string; remote: boolean }): ApplyScope {
  const raw = (job.location ?? "").trim();
  if (!raw) return { kind: "unknown" };
  const info = describeLocation(raw, job.remote, "en");
  if (job.remote && info.worldwide) return { kind: "worldwide" };
  // Remote: the countries of the location line (regions expanded, "A, B, or C" split by the shared parser in location.ts).
  // On-site: the line is a place ("Austin, TX, United States"); the country it names is who can work there.
  const codes = uniq(job.remote ? info.countries.map((n) => countryCode(n)) : placeCountryCodes(raw));
  return codes.length ? { kind: "list", codes } : { kind: "unknown" };
}

/** Tech & Startups / Worldwide role: the stored `countries` JSON. */
export function codesScope(raw: unknown): ApplyScope {
  const list = Array.isArray(raw) ? raw.filter((c): c is string => typeof c === "string") : [];
  if (list.some((c) => c.toLowerCase() === "worldwide")) return { kind: "worldwide" };
  // Old codes stored by earlier crawls ("FX" for France) count as the current one (QA FINAL_2 F-1).
  const codes = uniq(list.map((c) => canonicalCode(c)));
  return codes.length ? { kind: "list", codes } : { kind: "unknown" };
}

/** The public Tech detail shows the same explicit residence clause as the demo and the App. */
export function techDetailScope(countries: unknown, description: string): ApplyScope {
  const residence = readAdRequirements(description)?.residence;
  if (!residence) return codesScope(countries);
  const scope = codesScope(countries);
  if (!residence.countries.length) return { kind: "unknown" };
  const allowed = scope.kind === "list" ? residence.countries.filter((country) => scope.codes.includes(country)) : residence.countries;
  return allowed.length ? { kind: "list", codes: allowed } : { kind: "unknown" };
}

/** "yes" / "no" for a visitor's country; null when the role does not say or the country is unknown. */
export function visitorVerdict(scope: ApplyScope, country: string | null | undefined): "yes" | "no" | null {
  const c = (country ?? "").toUpperCase();
  if (!ISO.test(c) || c === "XX" || scope.kind === "unknown") return null;
  if (scope.kind === "worldwide") return "yes";
  return scope.codes.includes(c) ? "yes" : "no";
}

export const isOpenTo = (scope: ApplyScope, country: string) => visitorVerdict(scope, country) === "yes";

/** Country names in the page language, for the "Open to applicants in" line. */
export function scopeNames(codes: string[], locale: string): string[] {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  } catch {
    names = null;
  }
  return codes.map((c) => {
    try {
      return names?.of(c) ?? c;
    } catch {
      return c;
    }
  });
}
