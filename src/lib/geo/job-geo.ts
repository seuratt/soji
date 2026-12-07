import { canonicalCode } from "@/lib/location";
import { arProvinceLine, codeArrayCountries, countryCodeEvidence, countryPrefixes, isoCodes, parseLocation, storedCodeSupport, storedIso3Prefix, storedStateStands, underscoreForm, type ParsedLocation } from "./parse-location";
import { SUBDIVISION_CODES, subdivisionByName, subdivisionCountries } from "./subdivisions";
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
const US_PART = /^(?:the\s+)?(?:united\s+states(?:\s+of\s+america)?|u\.?s\.?a\.?|u\.s\.|us)$/i;
/**
 * Strong US evidence: a part of the line that is the United States by itself ("United States", "USA", "US"), a part that
 * is a US state code or a US state name, and neither the stored country's name nor its code anywhere in the line.
 */
export function usWrittenOut(location: string, stored: string): boolean {
  const parts = location.split(/[,;|/()·]|\s[-–—]\s/).map((x) => x.trim()).filter(Boolean);
  if (!parts.some((x) => US_PART.test(x))) return false;
  const usState = parts.some((x) => (/^[A-Z]{2}$/.test(x) && SUBDIVISION_CODES.US.includes(x)) || subdivisionByName(x.toLowerCase()).some((s) => s.country === "US"));
  if (!usState) return false;
  if (new RegExp(`\\b${stored}\\b`).test(location)) return false;
  // The stored country written as a name in any part ("Paris, France; Austin, TX, USA") keeps it.
  return !parts.some((x) => {
    const r = parseLocation(x);
    return r.confidence === "explicit" && r.countries !== "worldwide" && r.countries.includes(stored);
  });
}

function codeListNames(location: string, code: string): boolean {
  const items = location.replace(/[[\]"']/g, " ").split(/[,;|/\s]+/).filter(Boolean);
  // Not a list of states ("VA, MD"): the stored code must be no US, Canadian or Australian state.
  if (subdivisionCountries(code).some((c) => c === "US" || c === "CA" || c === "AU")) return false;
  return items.length >= 2 && items.every((x) => /^[A-Z]{2}$/.test(x)) && items.includes(code);
}

// A JSON code array read against the stored country: with stored US, a code that is also a US state
// ("MD", "PA", "VA"…) is that state, so it stands for US rather than the foreign country (QA B round 13b, Pedro).
function storedCodeArray(raw: string, storedCountry: string): string[] | null {
  const array = codeArrayCountries(raw);
  if (!array || storedCountry !== "US") return array;
  const us = new Set(SUBDIVISION_CODES.US);
  return [...new Set(array.map((c) => (us.has(c) ? "US" : c)))];
}

export function storedLooksMisread(rawLocation: string, storedCountry: string, p: ParsedLocation = parseLocation(rawLocation ?? ""), probe = false): boolean {
  const location = underscoreForm(rawLocation ?? "");
  if (p.countries === "worldwide" || !p.countries.length || !p.primary) return false;
  // A JSON array of codes: the stored country stands when the array lists it (QA B round 13, Pedro).
  const array = storedCodeArray(rawLocation ?? "", storedCountry);
  if (array) return !storedCountry || !array.includes(storedCountry);
  // Nothing stored: the reading fills it only when it does not rest on an unconfirmed country-or-state code.
  if (!storedCountry && !probe && unconfirmedStateCode(location ?? "", p)) return false;
  if (storedCountry && storedInCountryPosition(location ?? "", storedCountry)) return false;
  if (storedCountry && storedIso3Prefix(location, storedCountry)) return false;
  // A line that is only a list of two-letter codes naming the stored country ('["BO","HT","CL","PE","PA","MX"]') keeps it:
  // nothing says its codes are states (QA B round 12).
  if (storedCountry && codeListNames(location ?? "", storedCountry)) return false;
  if (storedCountry && p.countries.includes(storedCountry)) return false;
  // A state code of the stored country that nothing places in the reading's country keeps the stored country ("Itajaí, SC"
  // stored BR, "Greenbushes, WA" stored AU, "IN - Lebanon +2" stored US; QA B round 12, Pedro).
  if (storedCountry && storedStateStands(location, storedCountry, p.primary)) return false;
  // "La Rioja, AR": a whole Argentine province name before AR is Argentina, also over a stored US (QA B round 13, Pedro).
  if (storedCountry && p.primary === "AR" && arProvinceLine(location)) return true;
  // The line says the United States outright, with a US state or town, and never writes the stored country: the stored
  // country came from a town name ("Geneva, IL, United States" stored CH; QA B round 11, Pedro).
  if (storedCountry && storedCountry !== "US" && p.primary === "US" && p.countries.length === 1 && usWrittenOut(location, storedCountry)) return true;
  const support = storedCountry ? storedCodeSupport(location ?? "", storedCountry, p.primary) : [];
  // The stored code is a token of the text ("NC", or "Ga" after a known town: Pedro 2026-12-05).
  const misreadCode = !!storedCountry && ([...(location ?? "").matchAll(/\b[A-Z]{2}\b/g)].some(([t]) => t === storedCountry || subdivisionCountries(t).includes(storedCountry)) || support.some((x) => x.kind === "token" || x.kind === "subtoken"));
  if (storedCountry && !PRONE.has(storedCountry) && !misreadCode) return false;
  if (storedCountry) {
    // Structural safety (QA B round 4): a stored country the text backs anywhere is dropped only when the reading explains
    // every such place as something else; a stored code the text never mentions is dropped only for the misread-prone codes
    // when the text names a country or a state.
    if (support.some((x) => !x.explained)) return false;
    // With no support at all, the text must place every one of its places ("Moerdijk | Saint Michel Sur Orge, France |
    // Dorsten" keeps the Netherlands: two places are not read; QA B round 5).
    if (!support.length && !(PRONE.has(storedCountry) && (p.confidence === "explicit" || p.confidence === "subdivision") && !p.unread)) return false;
  }
  if (p.confidence === "explicit" || p.confidence === "subdivision") return true;
  return p.confidence === "city" && (misreadCode || !storedCountry);
}

/**
 * The country code a reading's main country really is (QA B round 6/7, Pedro): the reading rests on a code that is also a
 * country ("Kenitra, MA, 14000" read as Massachusetts), nothing confirms the state, so the role page and the backfill would
 * keep that code if it were stored (storedLooksMisread), and there is positive evidence for the country (its postcode shape
 * or one of its towns) with no known town of the reading's country. Null otherwise. Used at store time and
 * for rows stored with no country, so a new row never gets a country the page and the backfill would not give it.
 */
export function unconfirmedStateCode(location: string, p: ParsedLocation = parseLocation(location ?? "")): string | null {
  // A reading that names its country outright ("Americas, US-PA, King of Prussia") does not rest on a code.
  if (p.countries === "worldwide" || !p.primary || p.confidence === "explicit") return null;
  const loc = underscoreForm(location ?? "");
  // Two-letter codes: upper case anywhere, or a mixed-case part of its own after a comma ("Atlanta, Ga").
  const tokens = new Set([...[...loc.matchAll(/\b[A-Z]{2}\b/g)].map(([t]) => t), ...[...loc.matchAll(/,\s*([A-Za-z]{2})\.?\s*(?=$|[,;|·]|\s\d)/g)].map((m) => m[1].toUpperCase())]);
  // The main country written as its own code or name elsewhere ("CA / US / GB / …") is not a guess either.
  if (tokens.has(p.primary)) return null;
  for (const t of tokens) {
    if (t === p.primary || !isoCodes().has(t) || !subdivisionCountries(t).includes(p.primary)) continue;
    // Narrow (QA B round 7, Pedro): only with positive evidence for the country (a town of it, or its postcode shape) and
    // no known town of the reading's country; otherwise the reading stands ("Erie PA, 16502", "Pueblo, CO", "AF Mankato MN").
    if (!storedLooksMisread(loc, t, p, true) && countryCodeEvidence(loc, t, p.primary)) return namedCountries(loc).includes(p.primary) ? null : t;
  }
  return null;
}

/** True when the text backs a stored code in a place the reading does not explain away (storedCodeSupport). */
export function textBacksCode(location: string, code: string, primary: string): boolean {
  return storedCodeSupport(location ?? "", code, primary).some((x) => !x.explained);
}

/**
 * True when the stored code is written where a country goes, which backs it (QA B round 3): the last code of a place after
 * a region code ("Talca, ML, CL", "Andacollo, CO, CL": Maule and Coquimbo are not Melilla and Colorado), or a "CA-"/"CO-"
 * prefix the line uses for its places ("CA-ON-WATERLOO-440", "CO-Villavicencio-…, EC-Pichincha-Quito-…"). Not "US, VA" or
 * "DE, BW": a code that is a state of the country before it is that state, the misreading this rule must keep catching.
 */
export function storedInCountryPosition(location: string, stored: string): boolean {
  if (countryPrefixes(location).includes(stored)) return true;
  return location.split(/[;|·]/).some((seg) => {
    const parts = seg.split(",").map((x) => x.trim()).filter(Boolean);
    if (parts.length < 2) return false;
    const [prev, last] = parts.slice(-2);
    if (last !== stored || !/^[A-Z]{2,3}$/.test(prev) || prev === stored || SUBDIVISION_CODES[prev === "USA" ? "US" : prev]?.includes(stored)) return false;
    // Two codes alone ("QC, PH": Quezon City, Philippines) only when they are not two states of one country ("VA, MD").
    return parts.length >= 3 || !Object.values(SUBDIVISION_CODES).some((list) => list.includes(prev) && list.includes(stored));
  });
}

/**
 * Country names that, next to that other country, are nearly always its town or state: Lebanon (IN, TN, OH, PA, NH… a US
 * town name far more often than the country in US job lines) and Niger (a state of Nigeria). Names like Mexico, Poland or
 * Peru are left out on purpose: "Remote · Mexico, United States" lists two countries far more often than a US town.
 */
const COUNTRY_NAMED_PLACES: Record<string, string[]> = { LB: ["US"], NE: ["NG"] };

/**
 * Countries the text names outright by a full country name in their own segment ("Cayman Islands, Canada, Singapore"),
 * not a town, an abbreviation or a two-letter token, and not a name followed by another country's state ("Lebanon, TN").
 * A name that is also a town or state of a country the same location already shows (anywhere in the line, or in the stored
 * codes `context`) is that town, not a second country: "Lebanon, TN | Lebanon - West Main St", "USA - IN - Lebanon",
 * "Minna, Niger, Nigeria" (QA B round 3), unless a town of that country right before it places it there ("Beirut, Lebanon").
 */
export function namedCountries(location: string, context: string[] = []): string[] {
  const read = parseLocation(location ?? "").countries;
  const shown = new Set([...context, ...(Array.isArray(read) ? read : [])]);
  // Parts, with the location each belongs to: "|", ";" and "·" separate locations (QA B round 10: in "… Orge, France |
  // Dorsten" the next location's town does not make "France" a town).
  const groups = (location ?? "").split(/[;|·]/);
  const pieces = groups.flatMap((g, gi) => g.split(/,|\s+-\s+|\s+\/\s+/).map((x) => ({ text: x.replace(/^\s*remote\b\s*/i, "").trim(), gi }))).filter((x) => x.text);
  const segs = pieces.map((x) => x.text);
  const out: string[] = [];
  segs.forEach((seg, i) => {
    if (seg.length < 4 || /^[A-Z]{2,3}$/.test(seg)) return;
    const p = parseLocation(seg);
    if (p.confidence !== "explicit" || p.countries === "worldwide" || p.countries.length !== 1 || p.locality) return;
    const code = p.countries[0];
    const prev = i > 0 ? parseLocation(segs[i - 1]) : null;
    const placedThere = !!prev && prev.confidence === "city" && prev.countries !== "worldwide" && prev.countries.includes(code);
    if (!placedThere && (COUNTRY_NAMED_PLACES[code] ?? []).some((c) => c !== code && (shown.has(c) || segs.some((x, k) => k !== i && parseLocation(x).countries.includes(c))))) return;
    // "Indiana - Peru": after a state of another country in the same location, the name is a town of that state.
    if (prev && pieces[i - 1].gi === pieces[i].gi && prev.confidence === "subdivision" && prev.countries !== "worldwide" && prev.primary && prev.primary !== code) return;
    const nextRaw = pieces[i + 1]?.gi === pieces[i].gi ? segs[i + 1] : "";
    // "Lebanon, TN": a state code after the name makes it a town of that state's country.
    // Only a main state reading counts (US, Canada, Australia): "United Kingdom, EN, London" is England, not Enna (QA B round 12).
    if (/^[A-Z]{2,3}$/.test(nextRaw) && subdivisionCountries(nextRaw).some((c) => c !== code && (c === "US" || c === "CA" || c === "AU"))) return;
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
  // A JSON array of codes is the list of countries; the first leads unless the array lists the stored country (QA B round 13).
  const array = storedCodeArray(job.location ?? "", storedCountry);
  if (array?.length) {
    const lead = storedCountry && array.includes(storedCountry) ? storedCountry : array[0];
    const codes = [lead, ...array.filter((c) => c !== lead)];
    return { codes, country: lead, region: null, locality: null, fixed: codes.join() !== stored.join() || lead !== storedCountry };
  }
  if (storedLooksMisread(job.location ?? "", storedCountry, p)) {
    // Keep stored codes the reading did not contradict (a stored list may carry offices the text line abbreviates "+3").
    // A further country the text gives only through a state code it explains as a state of the main country is not listed
    // (QA B round 6: "Birmingham, AL, … Biloxi, MS" must not put Brazil, Italy or Albania in the job markup).
    const parsed = (p.countries as string[]).filter((c, i) => {
      if (i === 0 || c === p.primary || stored.includes(c)) return true;
      const support = storedCodeSupport(job.location ?? "", c, p.primary);
      return !support.length || support.some((x) => !x.explained);
    });
    // A misread-prone extra code stays when the text backs it (QA B round 4: never drop a genuine country the text supports).
    // Any extra code the text explains as something else goes ("Lübeck, SH, Germany, Schenkenberg, BB, Germany": Brandenburg,
    // not Barbados; QA B round 6).
    const extra = stored.filter((c) => {
      if (!ISO.test(c) || parsed.includes(c) || c === storedCountry) return false;
      const support = storedCodeSupport(job.location ?? "", c, p.primary);
      return support.length ? support.some((x) => !x.explained) : !PRONE.has(c);
    });
    return { codes: [...parsed, ...extra], country: p.primary, region: p.region, locality: p.locality, fixed: true };
  }
  // Stored codes stand; a suspicious code the text does not back is not stated as a fact.
  const textCodes = p.countries as string[];
  const listed = (c: string) => textCodes.includes(c) || codeListNames(job.location ?? "", c);
  const keep = stored.filter((c) => c === "worldwide" || !SUSPICIOUS_COUNTRIES.has(c) || listed(c));
  const named = stored.includes("worldwide") ? [] : namedCountries(job.location ?? "", keep).filter((c) => !keep.includes(c));
  const codes = [...keep, ...named];
  const country = storedCountry && (!SUSPICIOUS_COUNTRIES.has(storedCountry) || listed(storedCountry)) ? storedCountry : codes.find((c) => ISO.test(c)) ?? "";
  const same = country && p.primary === country;
  return { codes, country, region: same ? p.region : null, locality: same || !p.primary ? p.locality : null, fixed: codes.length !== stored.length || country !== storedCountry };
}

/**
 * The location part of a Worldwide role's JobPosting (Google Jobs), or null when the page must leave the JobPosting out.
 * On-site/hybrid roles get a clean town, the state and the country. Remote roles name the countries they accept; when the
 * location names none (unknown, or "Worldwide", which is not a country for Google) Google still needs one for TELECOMMUTE, so
 * the employer's own country is used when our data has it (company-country.ts; Pedro 2026-12-05), and otherwise there is no
 * JobPosting at all rather than an invented place. `names` gives country names for codes (the page language).
 */
export function worldJobPostingPlace(
  job: Pick<StoredWorldGeo, "workMode">,
  geo: WorldGeo,
  names: (codes: string[]) => string[],
  companyCountry: string | null = null,
): Record<string, unknown> | null {
  if (job.workMode === "remote") {
    const list = geo.codes.filter((c) => ISO.test(c));
    const accept = list.length ? list : companyCountry && ISO.test(companyCountry) ? [companyCountry] : [];
    if (!accept.length) return null;
    return { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: names(accept).map((name) => ({ "@type": "Country", name })) };
  }
  const address: Record<string, string> = { "@type": "PostalAddress" };
  if (geo.locality) address.addressLocality = geo.locality;
  if (geo.region) address.addressRegion = geo.region;
  if (geo.country) address.addressCountry = geo.country;
  return { jobLocation: { "@type": "Place", address } };
}

/** True when a remote role's JobPosting needs the employer's country (no country in its location). */
export const needsCompanyCountry = (job: Pick<StoredWorldGeo, "workMode">, geo: WorldGeo) => job.workMode === "remote" && !geo.codes.some((c) => ISO.test(c));
