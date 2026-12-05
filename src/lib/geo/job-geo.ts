import { canonicalCode } from "@/lib/location";
import { parseLocation, type ParsedLocation } from "./parse-location";
import { subdivisionCountries } from "./subdivisions";
import { SUSPICIOUS_COUNTRIES } from "./guard";

/**
 * Where a stored Worldwide role is, read again from its location text (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 P0.7,
 * "Podes concorrer" in §5.4), for pages and the "Can you apply from your country?" answer until the backfill has run.
 *
 * Rule (QA B round 2: the stored code was right 329/343 times, a free re-read made 19 rows worse): the stored code is
 * trusted. The text replaces it only when that row's stored code looks misread (storedLooksMisread, the same rule the
 * backfill uses). Otherwise the stored codes stand, minus suspicious codes nothing in the text confirms, plus countries the
 * text names outright by their full name ("Remote · Cayman Islands, Canada, Singapore"); a town name or a two-letter token
 * never adds a country ("Kingston, ON" is not Jamaica, "US-MA-Boston" is not Morocco, "Burlingame, CA" is not Canada).
 */
export type StoredWorldGeo = { location: string; country: string; countries: unknown; workMode: string };
export type WorldGeo = {
  /** Countries of the role (["worldwide"] when the text says so); empty when unknown. */
  codes: string[];
  /** Country of the first location ("" unknown). */
  country: string;
  region: string | null;
  locality: string | null;
  /** True when the stored codes were replaced or trimmed by the reading of the text. */
  fixed: boolean;
};

const ISO = /^[A-Z]{2}$/;
const storedList = (raw: unknown): string[] => {
  const v = typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return []; } })() : raw;
  return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string").map((c) => (c.toLowerCase() === "worldwide" ? "worldwide" : canonicalCode(c))) : [];
};

/**
 * Stored codes that loaders often got from a misread token (a US state, a German Land, a Swiss canton, an Indian state…):
 * the codes the backfill re-reads (audit P1.2 list). CA and IN are big (mostly right).
 */
export const MISREAD_PRONE = "VA NC AZ MO KY MS VU PA LB GA MA TN AL CO AR AT IE GR BW SN TH SH SL ST GE LI CW VC CL MC CM HR MH MP CG TG MG BA PR RS PE YT NL CA IN".split(" ");
const PRONE = new Set([...MISREAD_PRONE, ...SUSPICIOUS_COUNTRIES]);

/**
 * True when the text should replace a row's stored main country (role pages and the backfill share this rule):
 *  - the reading names a country or a state (confidence "explicit"/"subdivision"), or an unshared town when the stored code
 *    is a misreading of a two-letter token in the text ("Zwolle, NL" stored as Canada through Newfoundland), and
 *  - the stored country is not among the countries the text supports, and
 *  - the stored code is one loaders misread (MISREAD_PRONE / suspicious) or appears as a token in the text, or nothing was stored.
 */
export function storedLooksMisread(location: string, storedCountry: string, p: ParsedLocation = parseLocation(location ?? "")): boolean {
  if (p.countries === "worldwide" || !p.countries.length || !p.primary) return false;
  if (storedCountry && p.countries.includes(storedCountry)) return false;
  const misreadCode = !!storedCountry && [...(location ?? "").matchAll(/\b[A-Z]{2}\b/g)].some(([t]) => t === storedCountry || subdivisionCountries(t).includes(storedCountry));
  if (storedCountry && !PRONE.has(storedCountry) && !misreadCode) return false;
  if (p.confidence === "explicit" || p.confidence === "subdivision") return true;
  return p.confidence === "city" && (misreadCode || !storedCountry);
}

/**
 * Countries the text names outright by a full country name in their own segment ("Cayman Islands, Canada, Singapore"),
 * not a town, an abbreviation or a two-letter token, and not a name followed by another country's state ("Lebanon, TN").
 */
export function namedCountries(location: string): string[] {
  const segs = (location ?? "").split(/[,;|·]|\s+-\s+|\s+\/\s+/).map((x) => x.replace(/^\s*remote\b\s*/i, "").trim()).filter(Boolean);
  const out: string[] = [];
  segs.forEach((seg, i) => {
    if (seg.length < 4 || /^[A-Z]{2,3}$/.test(seg)) return;
    const p = parseLocation(seg);
    if (p.confidence !== "explicit" || p.countries === "worldwide" || p.countries.length !== 1 || p.locality) return;
    const code = p.countries[0];
    const nextRaw = segs[i + 1] ?? "";
    // "Lebanon, TN": a state code after the name makes it a town of that state's country.
    if (/^[A-Z]{2,3}$/.test(nextRaw) && subdivisionCountries(nextRaw).some((c) => c !== code)) return;
    const next = nextRaw ? parseLocation(nextRaw) : null;
    if (next && next.countries !== "worldwide" && (next.confidence === "subdivision" || next.confidence === "city") && next.primary && next.primary !== code) return;
    if (!out.includes(code)) out.push(code);
  });
  return out;
}

export function worldJobGeo(job: StoredWorldGeo): WorldGeo {
  const stored = storedList(job.countries);
  const storedCountry = job.country ? canonicalCode(job.country) : "";
  const p = parseLocation(job.location ?? "");
  if (p.countries === "worldwide") return { codes: stored.includes("worldwide") || !stored.length ? ["worldwide"] : stored, country: "", region: null, locality: null, fixed: false };
  if (storedLooksMisread(job.location ?? "", storedCountry, p)) {
    // Keep stored codes the reading did not contradict (a stored list may carry offices the text line abbreviates "+3").
    const parsed = p.countries as string[];
    const extra = stored.filter((c) => ISO.test(c) && !PRONE.has(c) && !parsed.includes(c) && c !== storedCountry);
    return { codes: [...parsed, ...extra], country: p.primary, region: p.region, locality: p.locality, fixed: true };
  }
  // Stored codes stand; a suspicious code the text does not back is not stated as a fact.
  const textCodes = p.countries as string[];
  const keep = stored.filter((c) => c === "worldwide" || !SUSPICIOUS_COUNTRIES.has(c) || textCodes.includes(c));
  const named = stored.includes("worldwide") ? [] : namedCountries(job.location ?? "").filter((c) => !keep.includes(c));
  const codes = [...keep, ...named];
  const country = storedCountry && (!SUSPICIOUS_COUNTRIES.has(storedCountry) || textCodes.includes(storedCountry)) ? storedCountry : codes.find((c) => ISO.test(c)) ?? "";
  const same = country && p.primary === country;
  return { codes, country, region: same ? p.region : null, locality: same || !p.primary ? p.locality : null, fixed: codes.length !== stored.length || country !== storedCountry };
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
