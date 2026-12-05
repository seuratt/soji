import { canonicalCode } from "@/lib/location";
import { parseLocation } from "./parse-location";
import { SUSPICIOUS_COUNTRIES } from "./guard";

/**
 * Where a stored Worldwide role is, read again from its location text (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 P0.7,
 * "Podes concorrer" in §5.4). Until the backfill has repaired the stored `country`/`countries`, pages and the "Can you apply
 * from your country?" answer use this instead of the stored codes: "Phoenix, AZ" stored as AZ answers US.
 *
 * Rule: the text wins when it names a country or a state (or a city that is not shared between countries) and disagrees
 * with the stored code; otherwise the stored codes stand, minus the suspicious codes nothing in the text confirms.
 */
export type StoredWorldGeo = { location: string; country: string; countries: unknown; workMode: string };
export type WorldGeo = {
  /** Countries of the role (["worldwide"] when the text says so); empty when unknown. */
  codes: string[];
  /** Country of the first location ("" unknown). */
  country: string;
  region: string | null;
  locality: string | null;
  /** True when the stored codes were replaced by the reading of the text. */
  fixed: boolean;
};

const ISO = /^[A-Z]{2}$/;
const storedList = (raw: unknown): string[] => {
  const v = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string").map((c) => (c.toLowerCase() === "worldwide" ? "worldwide" : canonicalCode(c))) : [];
};

export function worldJobGeo(job: StoredWorldGeo): WorldGeo {
  const stored = storedList(job.countries);
  const storedCountry = job.country ? canonicalCode(job.country) : "";
  const p = parseLocation(job.location ?? "");
  const confident = p.confidence === "explicit" || p.confidence === "subdivision" || p.confidence === "city";
  if (p.countries === "worldwide") return { codes: stored.includes("worldwide") || !stored.length ? ["worldwide"] : stored, country: "", region: null, locality: null, fixed: false };
  // The text wins when it disagrees with the stored codes or names more countries than were stored ("Remote · Cayman
  // Islands, Canada, Singapore" stored as [KY]: a Canadian can apply, QA B 2026-12-05).
  const parsed = p.countries as string[];
  if (confident && parsed.length && (p.primary !== storedCountry || stored.some((c) => ISO.test(c) && !parsed.includes(c)) || parsed.some((c) => !stored.includes(c)))) {
    // Keep stored codes the text also names, plus the text's own (a stored list may carry offices the text line abbreviates "+3").
    const extra = stored.filter((c) => ISO.test(c) && !SUSPICIOUS_COUNTRIES.has(c) && !(p.countries as string[]).includes(c) && c !== storedCountry);
    return { codes: [...p.countries, ...extra], country: p.primary || p.countries[0], region: p.region, locality: p.locality, fixed: true };
  }
  // Nothing better in the text: stored codes, but a suspicious code the text does not back is not stated as a fact.
  const textCodes = p.countries as string[];
  const keep = stored.filter((c) => c === "worldwide" || !SUSPICIOUS_COUNTRIES.has(c) || textCodes.includes(c));
  const country = storedCountry && (!SUSPICIOUS_COUNTRIES.has(storedCountry) || textCodes.includes(storedCountry)) ? storedCountry : keep.find((c) => ISO.test(c)) ?? "";
  return { codes: keep, country, region: country && p.primary === country ? p.region : null, locality: p.locality, fixed: keep.length !== stored.length || country !== storedCountry };
}

/**
 * The location part of a Worldwide role's JobPosting (Google Jobs): remote roles name the countries they accept and
 * nothing when unknown (never a guessed "Worldwide"); on-site/hybrid roles get a clean town, the state and the country.
 * `names` gives country names for codes (the page language).
 */
export function worldJobPostingPlace(job: Pick<StoredWorldGeo, "workMode">, geo: WorldGeo, names: (codes: string[]) => string[]): Record<string, unknown> {
  if (job.workMode === "remote") {
    const worldwide = geo.codes.includes("worldwide");
    const list = geo.codes.filter((c) => ISO.test(c));
    // Google needs a country for TELECOMMUTE eligibility; with none known the property is left out rather than invented.
    // "Worldwide" is not a country for Google: a role open everywhere states TELECOMMUTE only (no made-up Country). Google may
    // then leave it out of country-filtered remote results; listing every country would be noise (QA B 2026-12-05).
    if (worldwide) return { jobLocationType: "TELECOMMUTE" };
    if (!list.length) return { jobLocationType: "TELECOMMUTE" };
    return { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: names(list).map((name) => ({ "@type": "Country", name })) };
  }
  const address: Record<string, string> = { "@type": "PostalAddress" };
  if (geo.locality) address.addressLocality = geo.locality;
  if (geo.region) address.addressRegion = geo.region;
  if (geo.country) address.addressCountry = geo.country;
  return { jobLocation: { "@type": "Place", address } };
}
