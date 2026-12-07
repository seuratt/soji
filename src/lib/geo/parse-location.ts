import { CANONICAL_CODE, countryCode } from "@/lib/location";
import { cityCountries, townNamesOf, MAX_CITY_WORDS } from "./cities";
import { SHARED_SUBDIVISION_NAMES, SUBDIVISION_CODES, subdivisionByName, subdivisionCountries } from "./subdivisions";

/**
 * Location parser for job ads (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 §6 P0.1-6). Replaces the token scan that read
 * "Charlotte, NC, United States" as New Caledonia and "Málaga, AN" as Curaçao.
 *
 * Order of trust, per location (a location is one piece of a list split on ";", "|", " / "…):
 *  1. the source's own structured country code, when the caller passes one as an "ats" hint;
 *  2. a country (name, ISO-3, "US"/"UK") or a region ("Europe", "EMEA") named in the location;
 *  3. a state/province (code after a city, or full name) → its country;
 *  4. a city, when its name is not shared between countries (cities.ts);
 *  5. otherwise nothing: an unknown location is [], never a guess.
 * A 2-letter code is never a country only because Intl knows it: after a city it is first a state ("Phoenix, AZ"), and a
 * bare code that is also a US state ("VA" alone) gives nothing unless the rest of the text says which. Old ISO codes
 * (NH, AN, VD…) are never read from free text. The primary country is the country of the first location.
 */

const codes = (s: string) => s.split(" ");

const EU27 = codes("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE");
const EUROPE = [...EU27, ...codes("GB CH NO IS LI AL AD BA ME MK RS UA MD MC SM")];
const EEA = [...EU27, ...codes("IS LI NO")];
const MIDDLE_EAST = codes("AE BH EG IL IQ IR JO KW LB OM PS QA SA SY TR YE");
const AFRICA = codes("DZ AO BJ BW BF BI CM CV CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW");
const LATAM = codes("MX GT BZ HN SV NI CR PA CU DO PR CO VE EC PE BO BR PY UY AR CL HT JM TT");
const SOUTH_AMERICA = codes("CO VE EC PE BO BR PY UY AR CL GY SR");
const ASIA = codes("JP KR CN HK TW SG MY TH VN PH ID IN PK BD LK NP KH MM LA MN");
const OCEANIA = codes("AU NZ FJ PG");

/** Region words as people write them in job posts (lower case). One-country entries are countries. */
export const REGIONS: Record<string, string[]> = {
  europe: EUROPE, "european union": EU27, eu: EU27, eea: EEA, emea: [...EUROPE, ...MIDDLE_EAST, ...AFRICA],
  "north america": ["US", "CA"], "latin america": LATAM, latam: LATAM, "latin america and the caribbean": LATAM, "south america": SOUTH_AMERICA,
  americas: ["US", "CA", ...LATAM], "the americas": ["US", "CA", ...LATAM], apac: [...ASIA, ...OCEANIA], "asia pacific": [...ASIA, ...OCEANIA],
  asia: ASIA, oceania: OCEANIA, africa: AFRICA, "middle east": MIDDLE_EAST, mena: [...MIDDLE_EAST, ...codes("DZ LY MA MR TN SD")],
  nordics: codes("DK FI IS NO SE"), nordic: codes("DK FI IS NO SE"), dach: codes("DE AT CH"), benelux: codes("BE NL LU"),
  "western europe": codes("AT BE FR DE IE LU NL CH GB PT ES IT"), "eastern europe": codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT"),
  iberia: ["PT", "ES"], "southern europe": codes("PT ES IT GR MT CY HR SI"), "central europe": codes("AT CZ DE HU LI PL SK SI CH"),
  "central and eastern europe": codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT AT"), cee: codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT AT"),
  "european economic area": EEA, "british isles": codes("GB IE"), "central america": codes("BZ CR SV GT HN NI PA"),
  uk: ["GB"], "united kingdom": ["GB"], "great britain": ["GB"], britain: ["GB"], england: ["GB"], scotland: ["GB"], wales: ["GB"],
  // The former Netherlands Antilles are Curaçao, Sint Maarten and the Caribbean Netherlands, not the Netherlands (QA B round 13c).
  "netherlands antilles": codes("CW SX BQ"), "dutch antilles": codes("CW SX BQ"), "antillas neerlandesas": codes("CW SX BQ"),
  "northern ireland": ["GB"], us: ["US"], usa: ["US"], "united states": ["US"], "united states of america": ["US"],
};

const COUNTRY_ALIASES: Record<string, string> = {
  turkey: "TR", turkiye: "TR", russia: "RU", "south korea": "KR", korea: "KR", vietnam: "VN", "czech republic": "CZ", czechia: "CZ",
  "ivory coast": "CI", macedonia: "MK", "north macedonia": "MK", holland: "NL", brasil: "BR", deutschland: "DE", uae: "AE",
  "hong kong": "HK", taiwan: "TW", "cabo verde": "CV", "cape verde": "CV", swaziland: "SZ", burma: "MM", espana: "ES", "españa": "ES", espanha: "ES",
  italia: "IT", nederland: "NL", "the netherlands": "NL", belgique: "BE", belgie: "BE", schweiz: "CH", suisse: "CH", svizzera: "CH",
  osterreich: "AT", oesterreich: "AT", polska: "PL", sverige: "SE", danmark: "DK", norge: "NO", suomi: "FI", magyarorszag: "HU",
  "ceska republika": "CZ", mexique: "MX", "estados unidos": "US", "reino unido": "GB", "royaume uni": "GB",
  allemagne: "DE", alemania: "DE", alemanha: "DE", frankreich: "FR", francia: "FR", espagne: "ES", spanien: "ES", "irlanda": "IE",
  "republic of ireland": "IE", eire: "IE", ksa: "SA", "kingdom of saudi arabia": "SA", "mainland china": "CN", prc: "CN",
  congo: "CG", "republic of congo": "CG", "republic of the congo": "CG", "congo brazzaville": "CG", "dr congo": "CD", drc: "CD",
  "democratic republic of the congo": "CD", "democratic republic of congo": "CD", "congo kinshasa": "CD", "lao peoples democratic republic": "LA",
  "lao pdr": "LA", "st vincent grenadines": "VC", "st vincent and the grenadines": "VC", "st vincent and grenadines": "VC",
  "saint vincent grenadines": "VC", "saint vincent and grenadines": "VC", "saint vincent and the grenadines": "VC",
  "diego garcia": "IO", "british indian ocean territory": "IO", "rd congo": "CD", rdc: "CD",
  // Places named outright (QA B round 3: "OCONUS-Accension Island", "OCONUS-Saipan-Garapan" are St Helena and the N. Marianas).
  "ascension island": "SH", "accension island": "SH", "ascension islands": "SH", saipan: "MP", tinian: "MP",
  // "Herzegowina" (German/older spelling; QA B round 6: "Bosanski brod, Bosnia and Herzegowina, Smederevo, Serbia").
  "sao tome": "ST", "sao tome and principe": "ST", "sao tome e principe": "ST",
  "bosnia and herzegowina": "BA", "bosnia herzegowina": "BA", "bosnien und herzegowina": "BA", "bosnien herzegowina": "BA", "bosnien herzegovina": "BA",
  // Bonaire, Sint Eustatius and Saba are the Caribbean Netherlands (BQ), not the Netherlands (QA B round 13c).
  bonaire: "BQ", kralendijk: "BQ", "sint eustatius": "BQ", "st eustatius": "BQ", "saint eustatius": "BQ", saba: "BQ",
  "bonaire sint eustatius and saba": "BQ", "bonaire sint eustatius saba": "BQ", "bonaire saint eustatius and saba": "BQ",
  "nouvelle caledonie": "NC", ελλαδα: "GR", ελλάδα: "GR", "россия": "RU", "polska rzeczpospolita": "PL", "澳門": "MO", "polynesie francaise": "PF",
};

/** ISO-3 codes some ATS write ("DEU - Bavaria - Munich", "Toronto, ON, CAN"); only read as a whole upper-case part. */
const ISO3: Record<string, string> = {
  USA: "US", GBR: "GB", DEU: "DE", FRA: "FR", ESP: "ES", ITA: "IT", NLD: "NL", BEL: "BE", CHE: "CH", AUT: "AT", IRL: "IE", PRT: "PT",
  POL: "PL", SWE: "SE", NOR: "NO", DNK: "DK", FIN: "FI", CZE: "CZ", HUN: "HU", ROU: "RO", BGR: "BG", GRC: "GR", IND: "IN", AUS: "AU",
  NZL: "NZ", BRA: "BR", MEX: "MX", ARG: "AR", CHL: "CL", COL: "CO", JPN: "JP", CHN: "CN", KOR: "KR", SGP: "SG", MYS: "MY", PHL: "PH",
  IDN: "ID", THA: "TH", VNM: "VN", ZAF: "ZA", NGA: "NG", KEN: "KE", EGY: "EG", ISR: "IL", TUR: "TR", SAU: "SA", ARE: "AE", CAN: "CA",
  LUX: "LU", SVK: "SK", SVN: "SI", HRV: "HR", SRB: "RS", UKR: "UA", EST: "EE", LVA: "LV", LTU: "LT", CRI: "CR", PER: "PE", URY: "UY",
  HKG: "HK", TWN: "TW", PAK: "PK", MAR: "MA", QAT: "QA", MLT: "MT", CYP: "CY", ISL: "IS",
  // More ATS forms (QA B round 2: "Waké, Maradi, NER"); still read only as a whole upper-case part.
  NER: "NE", COD: "CD", COG: "CG", CMR: "CM", SEN: "SN", CIV: "CI", GHA: "GH", ETH: "ET", TZA: "TZ", UGA: "UG", RWA: "RW", MLI: "ML",
  BFA: "BF", TCD: "TD", GAB: "GA", AGO: "AO", MOZ: "MZ", ZMB: "ZM", ZWE: "ZW", MWI: "MW", MDG: "MG", SLE: "SL", LBR: "LR", GIN: "GN",
  BEN: "BJ", TGO: "TG", SDN: "SD", SOM: "SO", LBN: "LB", JOR: "JO", IRQ: "IQ", BGD: "BD", LKA: "LK", NPL: "NP", MMR: "MM", KHM: "KH",
  LAO: "LA", HTI: "HT", DOM: "DO", GTM: "GT", HND: "HN", SLV: "SV", NIC: "NI", PAN: "PA", ECU: "EC", BOL: "BO", PRY: "PY", VEN: "VE",
  JAM: "JM", TTO: "TT", OMN: "OM", KWT: "KW", BHR: "BH", DZA: "DZ", TUN: "TN", KAZ: "KZ", GEO: "GE", ARM: "AM", AZE: "AZ", MDA: "MD",
  ALB: "AL", MKD: "MK", BIH: "BA", MNE: "ME",
};
/**
 * The line opens with the ISO-3 code of the stored country as an office-code prefix ("IND-BLR-Divyasree Technopolis, St. Louis,
 * Missouri", "IND CHNN 32 A&B 3RD FL Unit 2"): the stored country stands (geo dry run 2026-12-07, IN→US bucket).
 */
export function storedIso3Prefix(raw: string, stored: string): boolean {
  const m = /^\s*([A-Z]{3})(?:[-_ ]|$)/.exec(raw ?? "");
  return !!m && !!stored && (ISO3[m[1]] ?? ISO3_LAST[m[1]]) === stored;
}
/**
 * Small countries whose two-letter codes the guard watches (QA B round 7: "George, Caue, São Tomé, STP"). Read only as the
 * whole last part of a line (QA B round 8). Left out: codes that are also words or common abbreviations in capitals (AND,
 * COM, TON, CAF, SUR, NAM, MUS, DMA, BLR for Bangalore, TLS, ASM, BRN, NCL, MCO, SYR, SLB, TUV, VAT, GUM, PNG, SSD, DJI,
 * MNG) and SHN (a British area code: "Handforth, SHN, SK9 3RN").
 */
const ISO3_LAST: Record<string, string> = {
  STP: "ST", BWA: "BW", SWZ: "SZ", LSO: "LS", CPV: "CV", GNB: "GW", GMB: "GM", MRT: "MR", SYC: "SC",
  ERI: "ER", BDI: "BI", GNQ: "GQ", LBY: "LY", VUT: "VU", MHL: "MH", FJI: "FJ",
  WSM: "WS", KIR: "KI", FSM: "FM", PLW: "PW", NRU: "NR", LIE: "LI", SMR: "SM",
  CUW: "CW", VCT: "VC", LCA: "LC", KNA: "KN", ATG: "AG", GRD: "GD", BRB: "BB", BHS: "BS", BLZ: "BZ", GUY: "GY",
  BTN: "BT", MDV: "MV", AFG: "AF", TJK: "TJ", KGZ: "KG", TKM: "TM", UZB: "UZ", RUS: "RU",
  YEM: "YE", IRN: "IR", PRI: "PR", MNP: "MP", MYT: "YT", PYF: "PF", GRL: "GL",
};

/** Upper-case 2-letter tokens that are also English words or abbreviations: never a country when they stand alone. */
const WORD_CODES = new Set(codes("IS NO ME OR AS TO SO BE AM AT BY DO IF ON UP OK HE WE MY US NA SA IT IN ID AN HI OH"));
/**
 * ISO codes of small countries that job feeds almost never write as "City, XX". After a city, the state reading wins
 * over them even when it is a weak one ("Böblingen, BW" is Baden-Württemberg, not Botswana).
 */
const TINY = new Set(codes("VA VU CW NC KY MS MO BW SN SL ST SH TG MH CG MG YT NU LI SC GL AI AG SZ VC KN LC PW FM TV KI WS NR AD SM MC BQ SX"));
/** Postcode shapes that tell apart a state name two countries share (QA B round 10: La Rioja, AR or ES). */
const SHARED_NAME_POSTCODE: Record<string, RegExp> = { AR: /^[1-9]\d{3}$/, ES: /^(?:0[1-9]|[1-4]\d|5[0-2])\d{3}$/ };
/** German state codes that are also small countries: the German reading needs a German place next to it (QA B round 10). */
const GERMAN_STATE_NEEDS_TOWN = new Set(["SL", "SN", "BW"]);
/**
 * The 24 Argentine provinces (and the capital), lower case without accents (QA B round 13, Pedro): "<province>, AR" is
 * Argentina, also over a stored US; ", AR" after anything else stays Arkansas.
 */
const AR_PROVINCES = new Set(
  `buenos aires|provincia de buenos aires|ciudad autonoma de buenos aires|ciudad de buenos aires|caba|capital federal|catamarca|chaco|chubut|
  cordoba|corrientes|entre rios|formosa|jujuy|la pampa|la rioja|mendoza|misiones|neuquen|rio negro|salta|san juan|san luis|santa cruz|santa fe|
  santiago del estero|tierra del fuego|tucuman`.split("|").map((x) => x.trim()),
);
/** "<province>, AR": the part right before the code is a whole Argentine province name. */
function arProvinceBefore(parts: Part[], f: Found): boolean {
  return f.m.type === "code" && f.m.code === "AR" && f.word === 0 && f.part > 0 && AR_PROVINCES.has(parts[f.part - 1].words.map((w) => w.low).join(" "));
}
/** Codes that, standing alone next to "Remote", are more often a country than a US state. */
const REMOTE_COUNTRY_FIRST = new Set(codes("CA DE IN IL CO AR ID"));
const WORLD_WORDS = new Set(["worldwide", "anywhere", "global", "globally", "everywhere", "world"]);
const AMBIGUOUS_WORDS = new Set(["jersey", "chad", "guinea"]);
/** Words that carry no place: they never make a code "follow a city". */
const FILLER = new Set(
  `remote remotely hybrid onsite on site office offices home homeoffice homebased based from work working wfh virtual telecommute telework
  telecommuting flexible fully full time part only in the of or and any location locations multiple various several other country countries
  region regions area areas metro metropolitan greater hq headquarters field nationwide national statewide within timezone tz open to
  candidates applicants residents citizens must be located preferred required eligible store branch hub campus anywhere worldwide global
  globally everywhere world a an all across city state province first job jobs`.split(/\s+/),
);
/** Country names that are also a state of another country, read as the state when that country is named after them. */
const COUNTRY_NAMED_STATES: Record<string, string> = { niger: "NG" };
const EXCLUDE_RE = /\b(?:except(?:\s+for)?|excluding|excl|outside(?:\s+of)?|other\s+than|not\s+in|but\s+not|without)\b/i;

/**
 * Codes Intl names that are not places a job can be in: groupings (EU, UN), reserved or exceptional codes (Ascension AC,
 * Tristan da Cunha TA, Canary Islands IC, Ceuta EA, Clipperton CP, Diego Garcia DG, Sark CQ), uninhabited territories (AQ BV HM
 * UM) and the unknown code ZZ. "Pica, TA, CL" is Tarapacá in Chile (QA B 2026-12-05).
 */
const NOT_COUNTRIES = new Set(codes("XK EU UN EZ QO AC TA IC EA CP DG CQ ZZ AQ BV HM UM"));
let allCodesCache: Set<string> | null = null;
/** Current ISO 3166 codes (old ones like NH, AN, VD, FX excluded). */
export function isoCodes(): Set<string> {
  if (allCodesCache) return allCodesCache;
  const dn = new Intl.DisplayNames(["en"], { type: "region" });
  const out = new Set<string>();
  for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      try {
        const n = dn.of(a + b);
        if (n && n !== a + b && !CANONICAL_CODE[a + b] && !NOT_COUNTRIES.has(a + b)) out.add(a + b);
      } catch {
        /* not a region code */
      }
    }
  }
  allCodesCache = out;
  return out;
}

export const norm = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/['‘’`]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Key form of a town name (dedupe keys, "+N locations"): accents folded, ß → ss, and the German ue/oe/ae spelling folded the
 * same way as the umlaut, so München, Muenchen and Munchen are one town (QA B round 3). Only after a consonant or at the start
 * of a word ("Quedlinburg" keeps its "ue"); a key, never shown.
 */
export const foldTown = (x: string) =>
  x.normalize("NFKD").replace(/\p{M}+/gu, "").replace(/ß/g, "ss").toLowerCase().replace(/(^|[^a-z]|[bcdfghjklmnprstvwxz])([aou])e/g, "$1$2").replace(/[^a-z0-9]+/g, " ").trim();

type Ev = { country: string; w: number; kind: "explicit" | "subdivision" | "city" | "code" | "postal" | "hint"; at: number; fromCode?: boolean };
type Word = { raw: string; low: string };
type Part = { words: Word[]; text: string };

/** What a location string says about where the job is. */
export type ParsedLocation = {
  /** Countries in the order of the locations; "worldwide" only when the text says so. */
  countries: string[] | "worldwide";
  /** Country of the first location ("" when unknown, worldwide or a multi-country region). */
  primary: string;
  /** State/province of the first location as written ("NC", "Bavaria"), or null. */
  region: string | null;
  /** Town or city of the first location, without postal codes, store numbers or country words; null when none. */
  locality: string | null;
  /** How the primary country was found. */
  confidence: "explicit" | "subdivision" | "city" | "code" | "hint" | "none";
  /** True when a bare code could be a state or a country and nothing decided it ("VA" alone). */
  ambiguous: boolean;
  /** Places of the line the reading could not place in any country ("Moerdijk | Saint Michel Sur Orge, France | Dorsten": 2). */
  unread?: number;
};

export type ParseOptions = {
  /** A country code the source gives for this role. */
  hint?: string;
  /** "ats": the board's own structured field (trusted unless the text names another country); "confirm": a third-party guess (Stapply), used only to break ties or fill a blank. */
  hintTrust?: "ats" | "confirm";
};

const POSTAL: { re: RegExp; country: string }[] = [
  { re: /\b[A-Z]\d[A-Z][ -]?\d[A-Z]\d\b/, country: "CA" },
  { re: /\b[1-9]\d{3}(?:[A-Z]{2}| (?!(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b)[A-Z]{2})\b/, country: "NL" },
  { re: /\b(?:[A-Z]{1,2}\d{1,2}[A-Z]?) \d[A-Z]{2}\b/, country: "GB" },
];

/**
 * US ZIP code prefixes (first three digits) per state, USPS ranges. A ZIP after a state code confirms that state only when it
 * is one of that state's ("Erie PA, 16502" yes; "Kenitra, MA, 14000" no: 140 is New York; QA B round 7).
 */
const ZIP3: Record<string, [number, number][]> = {
  AL: [[350, 369]], AK: [[995, 999]], AZ: [[850, 865]], AR: [[716, 729], [755, 755]], CA: [[900, 961]], CO: [[800, 816]], CT: [[60, 69]],
  DE: [[197, 199]], DC: [[200, 205], [569, 569]], FL: [[320, 349]], GA: [[300, 319], [398, 399]], HI: [[967, 968]], ID: [[832, 838]],
  IL: [[600, 629]], IN: [[460, 479]], IA: [[500, 528]], KS: [[660, 679]], KY: [[400, 427]], LA: [[700, 714]], ME: [[39, 49]],
  MD: [[206, 219]], MA: [[10, 27], [55, 55]], MI: [[480, 499]], MN: [[550, 567]], MS: [[386, 397]], MO: [[630, 658]], MT: [[590, 599]],
  NE: [[680, 693]], NV: [[889, 898]], NH: [[30, 38]], NJ: [[70, 89]], NM: [[870, 884]], NY: [[100, 149], [5, 5], [63, 63]],
  NC: [[270, 289]], ND: [[580, 588]], OH: [[430, 459]], OK: [[730, 749]], OR: [[970, 979]], PA: [[150, 196]], RI: [[28, 29]],
  SC: [[290, 299]], SD: [[570, 577]], TN: [[370, 385]], TX: [[750, 799], [885, 885]], UT: [[840, 847]], VT: [[50, 59]],
  VA: [[201, 201], [220, 246]], WA: [[980, 994]], WV: [[247, 268]], WI: [[530, 549]], WY: [[820, 831]],
};
/** True when a five-digit ZIP belongs to that US state. */
export function zipFitsState(state: string, zip: string): boolean {
  const n = Number(zip.slice(0, 3));
  return (ZIP3[state] ?? []).some(([a, b]) => n >= a && n <= b);
}
/** A US state code followed by one of its own ZIPs, with or without a comma ("MA 02108", "PA, 16502"). */
export function hasStateZip(text: string, state?: string): boolean {
  return [...text.matchAll(/\b([A-Z]{2}),?\s+(\d{5})(?:-\d{4})?\b/g)].some(([, t, zip]) => (!state || t === state) && zipFitsState(t, zip));
}

/** Splits a location string into locations ("London; New York", "VA; MD; Bowie, MD, USA", "US/Canada"). */
function segmentsOf(text: string): string[] {
  return text
    .split(/\s*(?:;|\||\n|·|•| \/ | \+ )\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Parts of one location: "Charlotte, NC, United States" → 3 parts; parentheses become parts at the end. */
function partsOf(seg: string): Part[] {
  const inside = [...seg.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const outside = seg.replace(/\([^)]*\)/g, ", ");
  const pieces = [...outside.split(/,|>|\s[-–—]\s|\/|\s[-–—]$|^[-–—]\s/), ...inside.flatMap((x) => x.split(/,|\/|\s[-–—]\s/))];
  const parts: Part[] = [];
  for (const piece of pieces) {
    const cleaned = piece.replace(/\b[1-9]\d{3} ?[A-Z]{2}\b(?! ?\d)/g, (x) => (/^\d{4} ?(?:AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)$/.test(x) ? x : " 0000 ")).replace(/\bu\.\s?s\.(?:\s?a\.)?/gi, " US ").replace(/\./g, "").replace(/['‘’`]/g, "");
    const words = cleaned
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .map((raw) => ({ raw, low: norm(raw) }));
    if (words.length) parts.push({ words, text: piece.trim() });
  }
  return parts;
}

const isPostal = (w: string) => /^\d{3,6}$/.test(w) || /^\d{4}[A-Z]{2}$/.test(w) || /^[A-Z]\d[A-Z]\d?[A-Z]?\d?$/.test(w);
/** Filler: no place in it. An upper-case code ("IN", "OR") is never filler, even when the lower-case word is. */
const isFiller = (w: Word) => (FILLER.has(w.low) && !/^[A-Z]{2,4}$/.test(w.raw)) || isPostal(w.raw) || /^\d+$/.test(w.raw);

type Match =
  | { type: "region"; countries: string[]; one: boolean }
  | { type: "subname"; countries: string[]; shared: boolean; name: string }
  | { type: "code"; code: string }
  | { type: "city"; countries: string[]; homonym: boolean; weak?: boolean; tiny?: boolean; street?: boolean }
  | { type: "world" };

/** The longest place phrase starting at word i of a part. */
function matchAt(words: Word[], i: number, totalWords: number, lowerText: boolean, lastPart = false): { n: number; m: Match } | null {
  const max = Math.min(Math.max(6, MAX_CITY_WORDS), words.length - i);
  for (let n = max; n >= 1; n--) {
    const slice = words.slice(i, i + n);
    const phrase = slice.map((w) => w.low).join(" ");
    if (n === 1) {
      const raw = slice[0].raw;
      if (/^[A-Z]{2}$/.test(raw) && raw !== "US" && raw !== "UK" && raw !== "EU") {
        // "Poland OR Romania": an upper-case word between two names is a word; so is a token inside an upper-case phrase
        // ("VILLARES DE LA REINA"), unlike a state after a town ("NEW YORK NY", "US-MA-TEWKSBURY").
        const prev = words[i - 1]?.raw ?? "";
        const next = words[i + 1]?.raw ?? "";
        const between = !!prev && !!next && /^\p{Lu}\p{L}+$/u.test(prev) && /^\p{Lu}\p{L}+$/u.test(next);
        const caps = (w: string) => /^\p{Lu}{2,}$/u.test(w);
        if (between && (WORD_CODES.has(raw) || (caps(prev) && caps(next) && Math.max(prev.length, next.length) >= 3))) return null;
        return { n, m: { type: "code", code: raw } };
      }
      if (/^[A-Z]{3,5}$/.test(raw) && words.length === 1 && ISO3[raw]) return { n, m: { type: "region", countries: [ISO3[raw]], one: true } };
      if (/^[A-Z]{3}$/.test(raw) && words.length === 1 && lastPart && ISO3_LAST[raw]) return { n, m: { type: "region", countries: [ISO3_LAST[raw]], one: true } };
      if (/^[A-Z]{3,5}$/.test(raw) && subdivisionCountries(raw).length && raw !== "USA") return { n, m: { type: "code", code: raw } };
      if (phrase === "us" && raw !== "US" && totalWords > 3) return null;
      if (phrase === "can" && raw !== "CAN") return null;
      if (AMBIGUOUS_WORDS.has(phrase)) return null;
    }
    // Lower-case city and state names inside a capitalised text are ordinary words ("Somewhere nice", "para").
    const capital = !/^\p{Ll}/u.test(slice[0].raw) || lowerText;
    if (phrase === "georgia" && capital) return { n, m: { type: "subname", countries: ["US", "GE"], shared: true, name: slice.map((w) => w.raw).join(" ") } };
    const region = REGIONS[phrase];
    if (region) return { n, m: { type: "region", countries: region, one: region.length === 1 } };
    const subs = capital ? subdivisionByName(phrase) : [];
    const shared = capital ? SHARED_SUBDIVISION_NAMES[phrase] : undefined;
    const city = capital ? cityCountries(phrase) : undefined;
    const country = n <= 6 ? (COUNTRY_ALIASES[phrase] ?? (n <= 4 ? countryCode(phrase) : undefined)) : undefined;
    // A city that is also a state (New York, Berlin) or a country (Singapore, Luxembourg): the state/country reading.
    if (country && !CANONICAL_CODE[country]) return { n, m: { type: "region", countries: [country], one: true } };
    if (shared) return { n, m: { type: "subname", countries: [...new Set([...shared, ...subs.map((s) => s.country)])], shared: true, name: slice.map((w) => w.raw).join(" ") } };
    if (subs.length && !(city && !city.homonym && subs.length === 1 && city.countries[0] !== subs[0].country)) {
      return { n, m: { type: "subname", countries: [...new Set(subs.map((s) => s.country))], shared: subs.length > 1, name: slice.map((w) => w.raw).join(" ") } };
    }
    if (city) return { n, m: { type: "city", countries: city.countries, homonym: city.homonym, weak: city.weak, tiny: city.tiny } };
    if (n === 1 && WORLD_WORDS.has(phrase)) return { n, m: { type: "world" } };
  }
  return null;
}

type Found = { part: number; word: number; m: Match; words: Word[]; afterNew?: boolean };

/**
 * A country or region word is a name, not a place, when a street/building/company noun follows it in the same part ("1620 N
 * Lebanon St", "Lebanon Square", "Oceania Cruises", "Niger State") or a direction or "New"/"Port"/"Mount" comes before it
 * ("West Lebanon"). QA B 2026-12-05.
 */
const NAME_NOUNS = new Set(
  `st street ave avenue rd road square sq blvd boulevard branch drive dr lane ln way pkwy parkway plaza mall center centre college
  university hall valley cruises cruise airlines airways bank group inc ltd llc corp corporation company co pvt hospital school campus
  heights park hills township twp county city state province district parish municipality pi poligono calle avenida rua financial
  highway hwy pike turnpike ymca`.split(/\s+/),
);
const CITY_PREFIX = new Set(["little"]);
/** Street nouns that may follow a second word ("Lebanon Church Rd", "Lebanon Pike Rd"; QA B round 12). */
const STREET_NOUNS = new Set("st street ave avenue rd road blvd boulevard drive dr lane ln way pkwy parkway highway hwy pike".split(" "));
const NAME_PREFIX = new Set("west east north south new upper lower port fort mount mt saint st san santa little".split(" "));
function isNameNotPlace(words: Word[], i: number, n: number): boolean {
  const next = words[i + n];
  const prev = words[i - 1];
  // Two words to the street noun only after a house number ("2027 Lebanon Church Rd"; not "Malta Mdina Road").
  const after = words[i + n + 1];
  const street = !!next && !!after && STREET_NOUNS.has(after.low) && !!prev && /^\d+[a-z]?$/i.test(prev.raw);
  return (!!next && NAME_NOUNS.has(next.low)) || street || (!!prev && NAME_PREFIX.has(prev.low));
}

/**
 * A two-letter state/region code counts only in the town-region position ("Richmond, VA", "NEW YORK NY"), never as a token of a
 * street or store string (geo dry run 2026-12-07: 38k changes, these buckets wrong):
 *  - after a word with a digit in the same part: "1281 56 ST:DELTA", "03012-ST LAURENT…", "36350 DE BOOM", "3RD FL Unit 2";
 *  - right after a leading store number part, with more parts to come: "1701 - CS - BTB Duncan";
 *  - "PO Box"; "ST"/"STE" before a word (Saint: "ST VITAL CENTRE"); "DE" opening a part before a word (Dutch article: "DE BOOM");
 * and a region name that is also a common word ("Marche", French for market) counts only as a whole part ("Ancona, Marche"),
 * not inside a store name ("Outlet Marche Centrale").
 */
const WORD_REGION_NAMES = new Set(["marche"]);
function tokenInStreetOrStore(parts: Part[], pi: number, i: number, hit: { n: number; m: Match }): boolean {
  const words = parts[pi].words;
  if (hit.m.type === "subname") return hit.n < words.length && WORD_REGION_NAMES.has(words.slice(i, i + hit.n).map((w) => w.low).join(" "));
  if (hit.m.type !== "code" || !/^[A-Z]{2}$/.test(hit.m.code)) return false;
  const code = hit.m.code;
  const prev = words[i - 1];
  const next = words[i + 1];
  if (prev && /\d/.test(prev.raw)) return true;
  if (i === 0 && pi === 1 && parts.length > 2 && parts[0].words.every((w) => /^\d+$/.test(w.raw))) return true;
  if (code === "PO" && next?.low === "box") return true;
  if ((code === "ST" || code === "DE") && next && new RegExp(`(?:^|[^\\p{L}])${code}\\s+${next.raw}`, "u").test(parts[pi].text)) return code === "ST" || i === 0;
  return false;
}

function scanSegment(seg: string):{ parts: Part[]; found: Found[]; worldwide: boolean } {
  // Words in parentheses only count when the rest names no place ("Remote (Portugal)", but "Worldwide (US-based preferred)").
  if (/\([^)]*\)/.test(seg)) {
    const out = scanParts(partsOf(seg.replace(/\([^)]*\)/g, " ")), seg);
    // A small German place alone does not make the brackets filler: "Bomlitz (DEU)", "Steinhausen (Zug)", "Langenburg (SK)".
    if (out.worldwide || out.found.some((f) => !(f.m.type === "city" && f.m.tiny))) return out;
  }
  return scanParts(partsOf(seg), seg);
}

function scanParts(parts: Part[], seg: string, keepNew = false): { parts: Part[]; found: Found[]; worldwide: boolean } {
  const lowerText = !/\p{Lu}/u.test(seg);
  const total = parts.reduce((a, p) => a + p.words.length, 0);
  const found: Found[] = [];
  let worldwide = false;
  parts.forEach((p, pi) => {
    for (let i = 0; i < p.words.length; ) {
      const hit = matchAt(p.words, i, total, lowerText, pi === parts.length - 1);
      if (hit && hit.m.type === "region" && isNameNotPlace(p.words, i, hit.n)) {
        i += hit.n;
        continue;
      }
      // "New Florence, MO", "New Berlin": "New" before a foreign town makes another place (the longer name is matched first).
      // A US town keeps its reading ("New Milford" is Milford's state's place either way). QA B round 11.
      // A town name after a house number and before a street noun is a street ("5054 Delhi Pike", "1800 E Florence Blvd"),
      // and one after "Little" is another place ("W Little York Rd"): it counts only as much as a shared name and never
      // opens a place of its own (QA B round 13).
      const houseNo = (k: number) => /^\d+[a-z]?$/i.test(p.words[k]?.raw ?? "") || (/^[NSEW]{1,2}$/i.test(p.words[k]?.raw ?? "") && /^\d+[a-z]?$/i.test(p.words[k - 1]?.raw ?? ""));
      const street = !!hit && hit.m.type === "city" && ((STREET_NOUNS.has(p.words[i + hit.n]?.low ?? "") && houseNo(i - 1)) || CITY_PREFIX.has(p.words[i - 1]?.low ?? ""));
      const afterNew = !!hit && hit.m.type === "city" && p.words[i - 1]?.low === "new" && !hit.m.countries.includes("US");
      if (afterNew && !keepNew) {
        i += hit.n;
        continue;
      }
      if (hit && tokenInStreetOrStore(parts, pi, i, hit)) {
        i += hit.n;
        continue;
      }
      if (hit) {
        if (hit.m.type === "world") worldwide = true;
        else found.push({ part: pi, word: i, m: street && hit.m.type === "city" ? { ...hit.m, homonym: true, street: true } : hit.m, words: p.words.slice(i, i + hit.n), ...(afterNew ? { afterNew } : {}) });
        i += hit.n;
      } else i++;
    }
  });
  return { parts, found, worldwide };
}

type SegResult = {
  countries: string[];
  confidence: ParsedLocation["confidence"];
  region: string | null;
  locality: string | null;
  worldwide: boolean;
  /** Only a bare code was found; resolved later with the other locations. */
  bare: { code: string; nearRemote: boolean } | null;
  multi: boolean;
  /** The country this location is in when it names one country among regions ("Paris, Europe, France" → FR). */
  lead?: string;
  /** The country rests on a state code several countries share ("Carlisle, WA"): its readings, for the other locations to decide. */
  codeAlts?: string[];
};

/** Weight of a state reading of a code after a city (US, Canadian and Australian codes are the usual form). */
function subWeight(country: string, code: string): number {
  if (country === "US") return 50;
  if (country === "CA") return code === "NL" ? 15 : code === "PE" || code === "NU" ? 30 : 50;
  if (country === "AU") return code === "WA" || code === "SA" ? 40 : 45;
  return 25;
}

function resolveSegment(seg: string, hint: { code: string; w: number } | null, remoteLine = false): SegResult {
  const { parts, found, worldwide } = scanSegment(seg);
  const iso = isoCodes();
  const ev: Ev[] = [];
  const lastPart = (() => {
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].words.some((w) => !isFiller(w))) return i;
    return -1;
  })();
  const nonFillerWords = parts.reduce((a, p) => a + p.words.filter((w) => !isFiller(w)).length, 0);
  // "Talca, ML, CL", "Andacollo, CO, CL": town, region code, then a country code in the country position (the usual ATS
  // "City, State, Country" form). The last code is the country; the region code before it cannot pull another country
  // (Maule is not Melilla, Coquimbo is not Colorado). QA B round 3.
  const soloCode = (pi: number) => {
    const ws = parts[pi]?.words.filter((w) => !isFiller(w)) ?? [];
    return ws.length === 1 && /^[A-Z]{2,3}$/.test(ws[0].raw) ? ws[0].raw : null;
  };
  // Not after the code of a country that has it as a state ("Remote (US), Statewide (GA)", "US, VA": Georgia, Virginia).
  // Nor after another state code of one country ("Washington, DC/MD", "Arlington, VA, MD": US, Canadian or Australian state lists; QA B round 8).
  const prevCode = soloCode(lastPart - 1);
  const lastCode = soloCode(lastPart);
  const stateList = !!prevCode && !!lastCode && ["US", "CA", "AU"].some((c) => SUBDIVISION_CODES[c].includes(prevCode) && SUBDIVISION_CODES[c].includes(lastCode)) &&
    !found.some((f) => f.m.type === "city" && f.m.countries.includes(lastCode)); // "Bogotá, DC, CO" is Colombia
  const trailingCountry = lastPart >= 2 && lastCode && prevCode && lastCode !== prevCode && iso.has(lastCode) && !WORD_CODES.has(lastCode) && !stateList && !SUBDIVISION_CODES[prevCode === "USA" ? "US" : prevCode]?.includes(lastCode) ? lastCode : null;
  const placeWords = found.reduce((a, f) => a + f.words.length, 0);
  let region: string | null = null;
  let multi = false;

  // A country name is a town when a later part is a state of another country ("Lebanon, OH", "Panama City, FL"), unless
  // an earlier part already placed it in that country ("Karlsruhe, BW, Germany, Wien, Austria").
  const pos = (g: Found) => g.part * 100 + g.word;
  const laterOtherCountry = (f: Found, own: string[]) => {
    const before = found.some((g) => g.part < f.part && (g.m.type === "city" || g.m.type === "subname" || g.m.type === "code") && (g.m.type === "code" ? subdivisionCountries(g.m.code).some((c) => own.includes(c)) || own.includes(g.m.code) : g.m.countries.some((c) => own.includes(c))));
    if (before) return false;
    // "Netherlands, United States - CA": a state after another named country belongs to that country, not to this name.
    const namedBetween = (g: Found, c: string) => found.some((h) => h !== f && h.m.type === "region" && h.m.one && h.m.countries[0] === c && pos(h) > pos(f) && pos(h) < pos(g));
    return found.some((g) => (g.part > f.part || (g.part === f.part && g.word > f.word)) && (g.m.type === "code" ? subdivisionCountries(g.m.code).some((c) => !own.includes(c) && !namedBetween(g, c) && subWeight(c, (g.m as { code: string }).code) >= 40) : g.m.type === "subname" ? g.m.countries.some((c) => !own.includes(c)) && !g.m.shared : false));
  };

  // "Florence, AL", "Milan, TN": a town of another country right before a US state code that is not a strong state of
  // that country (US, Canada, Australia) nor its own code is the US town of that name (QA B round 11, Pedro).
  const usTown = (f: Found): boolean => {
    if (f.m.type !== "city" || f.m.countries.includes("US")) return false;
    // The code opens the next part ("Florence, AL") or follows the town in its own part ("Wexford PA"; QA B round 12).
    // DC in the town's own part is a capital district ("Bogotá D.C."), not Washington.
    const next = found.find((g) => g.m.type === "code" && ((g.part === f.part + 1 && g.word === 0) || (g.part === f.part && g.word === f.word + f.words.length && g.m.code !== "DC")))?.m as { code: string } | undefined;
    if (!next || !subdivisionCountries(next.code).includes("US")) return false;
    const own = f.m.countries;
    if (own.includes(next.code) || own.some((c) => subdivisionCountries(next.code).includes(c) && subWeight(c, next.code) >= 40)) return false;
    // A state of the town's own country stands ("Amstelveen, NH" is North Holland). Italian province codes are made from
    // their capital's name, so there only that town's own one stands ("Trento, TN", "Palermo, PA"; not "Florence, AL").
    const sub = own.filter((c) => subdivisionCountries(next.code).includes(c));
    if (!sub.length) return true;
    if (sub.some((c) => c !== "IT")) return false;
    const name = f.words.map((w) => w.low).join("");
    const code = next.code.toLowerCase();
    return !(name[0] === code[0] && name.slice(1).includes(code[1]));
  };
  const seenCodes = new Set<string>();
  const seenShared = new Set<string>();
  const germanAround = found.some((g) => (g.m.type === "city" || g.m.type === "region" || g.m.type === "subname") && g.m.countries.includes("DE"));
  const drenthe = (f: Found): boolean => {
    if (/\b[A-Z]{2},?\s+\d{5}(?:-\d{4})?\b/.test(seg) || /\b\d{5}(?:-\d{4})?\s*$/.test(seg)) return false;
    if (found.some((g) => g.m.type === "region" && g.m.one && g.m.countries[0] === "NL")) return true;
    const earlier = found.filter((g) => g.part < f.part || (g.part === f.part && g.word < f.word));
    const near = earlier[earlier.length - 1];
    if (!near || near.m.type !== "city" || !near.m.countries.includes("NL")) return false;
    // Right after it: the next part, or the next word of the same part.
    return (near.part === f.part - 1 && f.word === 0) || (near.part === f.part && near.word + near.words.length === f.word);
  };
  for (const f of found) {
    const at = f.part * 100 + f.word;
    const m = f.m;
    if (m.type === "region") {
      if (!m.one) multi = true;
      // "Niger, Nigeria": a country name that is also a state of a country named later is that state.
      const stateOf = COUNTRY_NAMED_STATES[f.words.map((w) => w.low).join(" ")];
      const stateLater = !!stateOf && found.some((g) => pos(g) > pos(f) && g.m.type === "region" && g.m.one && g.m.countries[0] === stateOf);
      // "OH-Holland-Nucl Pharm", "IN Angola - 127206": a country name right after a US state code in its own part is a town
      // of that state (QA B round 12).
      const afterUsState = m.one && found.some((g) => g.m.type === "code" && g.part === f.part && g.word === f.word - 1 && SUBDIVISION_CODES.US.includes(g.m.code) && !m.countries.includes(g.m.code));
      const demote = m.one && (stateLater || afterUsState || ((f.part < lastPart || f.word + f.words.length < parts[f.part].words.length) && laterOtherCountry(f, m.countries)));
      for (const c of m.countries) ev.push({ country: c, w: demote ? 20 : 100, kind: "explicit", at });
    } else if (m.type === "subname") {
      // "Georgia, Philippines, Ukraine": Georgia followed by another country's name, with nothing of the US around, is the
      // country (QA B round 4).
      const nextHit = found.find((g) => g.part === f.part + 1);
      const usAround = found.some((g) => g !== f && ((g.m.type === "code" && subdivisionCountries(g.m.code).includes("US")) || ((g.m.type === "subname" || g.m.type === "region" || g.m.type === "city") && g.m !== m && g.m.countries.includes("US"))));
      if (m.shared && m.countries.includes("GE") && nextHit?.m.type === "region" && nextHit.m.one && nextHit.m.countries[0] !== "US" && !usAround) {
        ev.push({ country: "GE", w: 100, kind: "explicit", at });
        continue;
      }
      // A shared name written again ("Victoria, BC - Sunrise of Victoria") is the same place: it counts once (QA B round 9).
      // Only when the first one is a town confirmed by the next part's state code of another country.
      if (m.shared && seenShared.has(m.name.toLowerCase())) continue;
      if (m.shared) {
        const next = found.find((g) => g.part === f.part + 1 && g.word === 0);
        const towns = cityCountries(f.words.map((w) => w.low).join(" "))?.countries ?? [];
        if (next?.m.type === "code" && subdivisionCountries(next.m.code).some((c) => towns.includes(c) && !m.countries.includes(c))) seenShared.add(m.name.toLowerCase());
      }
      // "Ontario, CA 91761" is a town in California: a state name followed by another country's state is a town too.
      const demote = !m.shared && f.part < lastPart && laterOtherCountry(f, m.countries);
      for (const c of m.countries) ev.push({ country: c, w: demote ? 20 : m.shared ? 30 : 60, kind: "subdivision", at });
      // A name two countries share takes the one whose postcode the line writes as a part of its own ("5300, LA RIOJA" is
      // Argentina, "26001, La Rioja" Spain; QA B round 10).
      if (m.shared) {
        for (const c of m.countries) {
          const shape = SHARED_NAME_POSTCODE[c];
          if (shape && parts.some((pt) => shape.test(pt.text))) ev.push({ country: c, w: 40, kind: "postal", at });
        }
      }
    } else if (m.type === "city") {
      // "Florence, AL", "Milan, TN": a town of another country followed by a US state code that is not a state of that
      // country, nor that country's own code, is the US town of that name; it counts only a little (QA B round 11).
      const usTownName = usTown(f);
      // A shared name counts a little; its first reading (London → GB) a hair more, so the name alone still decides.
      // A small German place alone gives no country (14 is under the bar of 15); it only backs German evidence.
      m.countries.forEach((c, k) => ev.push({ country: c, w: usTownName ? 10 : m.tiny ? 14 : m.street ? 15 : m.homonym ? (k === 0 ? 16 : 15) : 40, kind: "city", at }));
    } else if (m.type === "code") {
      const code = m.code;
      const bare = nonFillerWords === placeWords && found.length === 1;
      if (bare) continue;
      if (trailingCountry && f.part === lastPart && code === trailingCountry) {
        ev.push({ country: code, w: 100, kind: "explicit", at });
        continue;
      }
      if (trailingCountry && f.part === lastPart - 1) {
        for (const c of subdivisionCountries(code)) ev.push({ country: c, w: c === trailingCountry ? subWeight(c, code) : 5, kind: "subdivision", at, fromCode: true });
        continue;
      }
      // The same code written again backs only its main state readings ("Birmingham, AL, Montgomery, AL, Mobile, AL" is
      // Alabama, not minor readings that add up to Brazil, Italy and Albania; QA B round 6).
      if (seenCodes.has(code)) {
        for (const c of subdivisionCountries(code)) if (subWeight(c, code) >= 40) ev.push({ country: c, w: subWeight(c, code), kind: "subdivision", at, fromCode: true });
        continue;
      }
      seenCodes.add(code);
      // A town of the same country just before the code backs that reading ("Salvador, BA" Bahia, "Owendo, GA" Gabon,
      // "Vienna, VA" Virginia, "London, ON" Ontario).
      // The nearest town only: a US town of a foreign name before the code backs nothing, and neither does the same name
      // earlier in the line ("ALM-Florence Al Corps - Florence, AL 35630"; QA B round 12).
      const nearest = found.filter((g) => g.m.type === "city" && (g.part < f.part || (g.part === f.part && g.word < f.word))).pop();
      const town = nearest && !usTown(nearest) ? nearest : undefined;
      // A town right after the code backs it too ("GA-PORT GENTIL": Gabon, Port-Gentil).
      const after = found.find((g) => g.m.type === "city" && g.part === f.part && g.word === f.word + 1);
      // A small German place never backs a code that is also a US state ("Townsend, DE" stays Delaware; QA B round 11).
      const tinyVsUs = (g: Found | undefined) => !!g && g.m.type === "city" && !!g.m.tiny && subdivisionCountries(code).includes("US");
      const backs = (c: string) => ((town && town.m.type === "city" && town.m.countries.includes(c) && !tinyVsUs(town)) || (after && after.m.type === "city" && after.m.countries.includes(c) && !tinyVsUs(after)) ? 30 : 0);
      // A country code the town backs outranks a weak foreign state reading ("Santiago, CL" is Chile, not Castilla y León).
      const isoBacked = iso.has(code) && backs(code) > 0;
      for (const c of subdivisionCountries(code)) {
        if (isoBacked && subWeight(c, code) < 40) continue;
        // SL, SN, BW as a German state need something German in the place: a German town, Germany or a German state
        // ("Homburg, SL" is Saarland; "Région de Thiès, SN" is Senegal, "Bonthe, SL" Sierra Leone). QA B round 10.
        if (c === "DE" && GERMAN_STATE_NEEDS_TOWN.has(code) && !germanAround) continue;
        // "DR" is Drenthe only right after a Dutch town or place, or in a line naming the Netherlands; never after a street
        // word ("CORPORATE PARK DR, HENDERSON 89074", "Toledo DR Plant") or next to a US ZIP (QA B round 13, Pedro).
        if (c === "NL" && code === "DR" && !drenthe(f)) continue;
        ev.push({ country: c, w: subWeight(c, code) + backs(c), kind: "subdivision", at, fromCode: true });
      }
      if (iso.has(code)) ev.push({ country: code, w: (TINY.has(code) ? 20 : 40) + backs(code), kind: "code", at });
      if (arProvinceBefore(parts, f)) ev.push({ country: "AR", w: 60, kind: "subdivision", at });
    }
  }
  for (const { re, country } of POSTAL) if (re.test(seg)) ev.push({ country, w: 40, kind: "postal", at: 9999 });
  // A US ZIP after a state code ("CA 91011").
  if (/\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/.test(seg) && /\b([A-Z]{2})\s+\d{5}/.exec(seg)?.[1] && SUBDIVISION_CODES.US.includes(/\b([A-Z]{2})\s+\d{5}/.exec(seg)![1])) ev.push({ country: "US", w: 40, kind: "postal", at: 9999 });
  if (hint) ev.push({ country: hint.code, w: hint.w, kind: "hint", at: 99999 });

  // Bare code: "VA", "Remote-MO", "AZ".
  const onlyCode = found.length === 1 && found[0].m.type === "code" && nonFillerWords === placeWords ? (found[0].m as { code: string }).code : null;
  const locality = localityOf(parts, found);

  const score = new Map<string, { w: number; at: number; kinds: Set<Ev["kind"]> }>();
  // Towns alone never add up to a named country: three "Birmingham"s are not "United Kingdom" (cap below the 100 threshold).
  const cityTotal = new Map<string, number>();
  for (const e of ev) {
    const s = score.get(e.country) ?? { w: 0, at: e.w >= 25 ? e.at : 1e9, kinds: new Set() };
    if (e.kind === "city") {
      // Shared names count once per country: "London, Paris" is not the US because both names exist there too.
      const before = cityTotal.get(e.country) ?? 0;
      const cap = e.w < 25 ? 16 : 60;
      const add = Math.max(0, Math.min(e.w, cap - before));
      cityTotal.set(e.country, before + e.w);
      s.w += add;
    } else s.w += e.w;
    if (e.w >= 25) s.at = Math.min(s.at, e.at);
    s.kinds.add(e.kind);
    score.set(e.country, s);
  }
  // The winner rests on a state code shared by several countries (little else for it): keep the code's readings.
  const altsOf = (country: string): string[] | undefined => {
    if (found.some((f) => f.m.type === "region" || f.m.type === "subname")) return undefined;
    const own = ev.filter((e) => e.country === country);
    const codeW = own.filter((e) => e.fromCode).reduce((a, e) => a + e.w, 0);
    if (!codeW || (score.get(country)?.w ?? 0) - codeW >= 25) return undefined;
    // The code as a country is an alternative too when it is no US, Canadian or Australian state ("Bonthe, SL" next to
    // "Freetown, SL" is Sierra Leone, not Saarland; QA B round 9), and so is the weak state reading the segment chose.
    const alts = [...new Set(found.flatMap((f) => (f.m.type === "code" ? [...subdivisionCountries(f.m.code).filter((c) => c === country || subWeight(c, (f.m as { code: string }).code) >= 40), ...(iso.has(f.m.code) && !subdivisionCountries(f.m.code).some((c) => c === "US" || c === "CA" || c === "AU") ? [f.m.code] : [])] : [])))];
    return alts.length > 1 && alts.includes(country) ? alts : undefined;
  };
  const explicit0 = [...score.entries()].filter(([, s]) => s.w >= 100).sort((a, b) => a[1].at - b[1].at || b[1].w - a[1].w);
  // Weak state readings alone never add up to a country next to a real one: "Remote - CO, FL, GA, MA, MN, OR, TN…" is a
  // list of US states, not also India, Italy and Spain through Goa, Mantova or Málaga (QA B round 12).
  const solidEv = (c: string) => ev.some((e) => e.country === c && !(e.fromCode && e.kind === "subdivision" && e.w < 40));
  const explicit = explicit0.filter(([c]) => solidEv(c) || !explicit0.some(([d]) => d !== c && solidEv(d)));
  const pickRegion = (country: string) => {
    for (const f of found) {
      if (f.m.type === "subname" && f.m.countries.includes(country) && !f.m.shared) return f.m.name;
      if (f.m.type === "code" && subdivisionCountries(f.m.code).includes(country)) return f.m.code;
    }
    return null;
  };
  if (explicit.length) {
    // The source's own country field wins among countries the text also supports ("1620 N Lebanon St, Lebanon, IN" + ATS US).
    if (hint && hint.w >= 90) {
      const k = explicit.findIndex(([c]) => c === hint.code);
      if (k > 0) explicit.unshift(...explicit.splice(k, 1));
    }
    const countries = explicit.map(([c]) => c);
    // "Remote · Stockholm, United Kingdom": on a remote line (a list of places a remote role is open to), a town that is not
    // in the one named country (and no state or code says more) is a second place. Rule (QA B round 3): both countries are
    // read, the named country first, so neither is dropped. Off a remote line "Hyderabad, Pakistan" stays Pakistan only.
    if (remoteLine && !multi && countries.length === 1 && !found.some((f) => f.m.type === "subname" || f.m.type === "code")) {
      // Only a town in a part of its own ("US-SC-FLORENCE" is one written place in the US).
      const namedParts = new Set(found.filter((f) => f.m.type === "region" && f.m.one && f.m.countries[0] === countries[0]).map((f) => f.part));
      for (const f of found) if (f.m.type === "city" && !f.m.homonym && !namedParts.has(f.part) && !f.m.countries.includes(countries[0])) for (const c of f.m.countries) if (!countries.includes(c)) countries.push(c);
    }
    const top = explicit[0][1];
    region = countries.length === 1 ? pickRegion(countries[0]) : null;
    const confidence = top.kinds.has("explicit") ? "explicit" : top.kinds.has("subdivision") ? "subdivision" : top.kinds.has("hint") ? "hint" : "city";
    // With a region and one named country ("Nantes, Europe, France"), the named country is where the job is.
    // Only a country inside the region leads ("Central America, Mexico, Canada" names no single place).
    const inRegion = new Set(found.flatMap((f) => (f.m.type === "region" && !f.m.one ? f.m.countries : [])));
    const singles = found.filter((f) => f.m.type === "region" && f.m.one).map((f) => (f.m as { countries: string[] }).countries[0]).filter((c) => countries.includes(c) && inRegion.has(c));
    const allSingles = found.filter((f) => f.m.type === "region" && f.m.one).map((f) => (f.m as { countries: string[] }).countries[0]).filter((c) => countries.includes(c));
    const lead = multi ? (singles[0] ?? (new Set(allSingles).size === 1 ? allSingles[0] : undefined)) : countries[0];
    if (multi && lead && countries.length > 1) region = pickRegion(lead);
    return { countries, confidence, region, locality, worldwide, bare: null, multi: multi && countries.length > 1 && !lead, lead, codeAlts: countries.length === 1 ? altsOf(countries[0]) : undefined };
  }
  const ranked = [...score.entries()].sort((a, b) => b[1].w - a[1].w || a[1].at - b[1].at);
  if (onlyCode && !hint) {
    return { countries: [], confidence: "none", region: null, locality, worldwide, bare: { code: onlyCode, nearRemote: parts.some((p) => p.words.some((w) => /^remote$/i.test(w.raw))) }, multi: false };
  }
  if (onlyCode && hint) {
    // A bare code with a source country: the source decides when it is one of the code's readings (or an ATS field).
    const readings = [...subdivisionCountries(onlyCode), ...(iso.has(onlyCode) ? [onlyCode] : [])];
    const ok = hint.w >= 90 || (readings.includes(hint.code) && !(iso.has(onlyCode) && hint.code === onlyCode && subdivisionCountries(onlyCode).some((c) => subWeight(c, onlyCode) >= 40)));
    if (ok) return { countries: [hint.code], confidence: "hint", region: subdivisionCountries(onlyCode).includes(hint.code) ? onlyCode : null, locality, worldwide, bare: null, multi: false };
    return { countries: [], confidence: "none", region: null, locality, worldwide, bare: { code: onlyCode, nearRemote: parts.some((p) => p.words.some((w) => /^remote$/i.test(w.raw))) }, multi: false };
  }
  if (!ranked.length || ranked[0][1].w < 15) return { countries: [], confidence: "none", region: null, locality, worldwide, bare: null, multi: false };
  // A name shared by states of several countries and nothing else ("Victoria" alone): no guess unless the source says.
  const loneShared = found.length === 1 && found[0].m.type === "subname" && found[0].m.shared;
  if (loneShared && !hint && ev.every((e) => e.kind === "subdivision")) return { countries: [], confidence: "none", region: null, locality, worldwide, bare: null, multi: false };
  // Equal readings from the same words (a shared name) decide nothing; from different places the first location wins.
  if (ranked.length > 1 && ranked[1][1].w === ranked[0][1].w && ranked[1][1].at === ranked[0][1].at) return { countries: [], confidence: "none", region: null, locality, worldwide, bare: null, multi: false };
  const [best, s] = ranked[0];
  const confidence = s.kinds.has("subdivision") ? "subdivision" : s.kinds.has("explicit") ? "explicit" : s.kinds.has("postal") ? "subdivision" : s.kinds.has("city") ? "city" : s.kinds.has("hint") ? "hint" : "code";
  return { countries: [best], confidence, region: pickRegion(best), locality, worldwide, bare: null, multi: false, codeAlts: altsOf(best) };
}

/** Town of a location: the first part that is not a country, region, state, postal code or filler. */
function localityOf(parts: Part[], found: Found[]): string | null {
  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi];
    const inPart = found.filter((f) => f.part === pi);
    const covered = new Set(inPart.filter((f) => f.m.type !== "city").flatMap((f) => f.words.map((_, k) => f.word + k)));
    const kept = p.words.filter((w, i) => !covered.has(i) && !isPostal(w.raw) && !/^\d+$/.test(w.raw) && !FILLER.has(w.low) && w.low !== "store");
    if (!kept.length) continue;
    // Keep the written form of the remaining words, in order, from the original part text when possible.
    const text = p.text.replace(/\b\d{3,6}(?:-\d{4})?\b/g, " ").replace(/\b\d{4}\s?[A-Z]{2}\b/g, " ").replace(/^\s*store\s*/i, " ");
    const words = kept.map((w) => w.raw);
    const firstIdx = text.indexOf(words[0]);
    const lastWord = words[words.length - 1];
    const lastIdx = text.lastIndexOf(lastWord);
    const out = firstIdx >= 0 && lastIdx >= firstIdx ? text.slice(firstIdx, lastIdx + lastWord.length) : words.join(" ");
    const clean = out.replace(/\s+/g, " ").replace(/[\s,-]+$/, "").trim();
    if (clean && clean.length <= 80) return clean;
  }
  return null;
}

/**
 * One comma-separated location line can hold several places ("Jakarta, San Francisco, CA, Taipei", "Remote · Cairo, Lahore,
 * Karachi"): a new place starts at a town that is not shared between countries when the current place already has a town or a
 * country, or at a state of another country than the one already named ("London, UK, New York, NY"). Each place is then
 * read alone, so the first one is the role's main country and a state never pulls an earlier town's country (QA B 2026-12-05).
 */
function placesOf(seg: string): string[] {
  if (/[()]/.test(seg)) return [seg];
  const { parts, found } = scanSegment(seg);
  if (parts.length < 2) return [seg];
  const groups: Part[][] = [];
  let cur: Part[] = [];
  let hasTown = false;
  let country: string | null = null;
  let towns: string[] = [];
  // A list of towns in different countries ("London, Stockholm, New York, NY"), not one address ("Toledo, Ohio, United States").
  // A street named after a town ("1715 Montreal Road") is not one of the towns (QA B round 13b).
  const cityHits = found.filter((f) => f.m.type === "city" && !f.m.street).map((f) => (f.m as { countries: string[] }).countries);
  const listLike = cityHits.some((a, i) => cityHits.some((b, j) => j > i && !a.some((c) => b.includes(c))));
  /** Countries the towns of the current place can be in (shared names included). */
  let townCountries: string[] = [];
  const close = () => {
    groups.push(cur);
    cur = [];
    hasTown = false;
    country = null;
    towns = [];
    townCountries = [];
  };
  parts.forEach((p, pi) => {
    const inPart = found.filter((f) => f.part === pi);
    const first = inPart[0]?.m;
    const name = inPart[0]?.words.map((w) => w.low).join(" ") ?? "";
    // "Hanover Financial Center, Hanover, NH": the same town again is the same place.
    const repeat = !!name && towns.includes(name);
    const startsTown = first?.type === "city" && !first.homonym && !repeat;
    // "Lebanon, Indiana": a country word with no town before it and a state after it is itself the town.
    // "Kinshasa, Gauteng, South Africa": a state followed by its own country is one address ("Town, State, Country").
    const nextFirst = found.find((g) => g.part === pi + 1)?.m;
    const stateWithCountry = first?.type === "subname" && nextFirst?.type === "region" && nextFirst.one && first.countries.includes(nextFirst.countries[0]);
    const otherState = first?.type === "subname" && !first.shared && hasTown && !stateWithCountry && (!!country ? !first.countries.includes(country) : listLike && !first.countries.some((c) => townCountries.includes(c)));
    // "Dublin, Zurich": a state name that is also a town, in none of the countries the shared town before it can be in, is
    // the next place ("London, Ontario" stays one: London can be in Canada).
    // A written-out US state or Canadian province after a town of another country is that town's state, not a new place
    // ("Gloucester, Ontario": the named province beats the English town name; QA B round 13b).
    // When its own country follows ("Concord, Ontario, Canada"), or when it ends the place after towns outside the US and
    // Canada; "Los Angeles - Ontario" is still the Californian town and "Bradford, Ontario, CA" keeps the older reading.
    const usCaState = first?.type === "subname" && !first.countries.some((c) => c !== "US" && c !== "CA") && townCountries.length > 0 &&
      ((nextFirst?.type === "region" && nextFirst.one && first.countries.includes(nextFirst.countries[0])) ||
        (!nextFirst && !townCountries.some((c) => c === "US" || c === "CA")));
    const townState = first?.type === "subname" && !first.shared && !usCaState && townCountries.length > 0 && !first.countries.some((c) => townCountries.includes(c)) && !!cityCountries(name)?.countries.some((c) => first.countries.includes(c));
    // "London, Stockholm": a town that cannot be in any country the shared town before it names starts a new place.
    const awayFromShared = startsTown && first?.type === "city" && townCountries.length > 0 && !first.countries.some((c) => townCountries.includes(c));
    // "Cape Town, in Singapore, Wellington", "Dublin, Poland OR Romania": a country none of the towns is in, in a list that
    // goes on (another part after it, or several countries in the part), starts a new place; "Salamanca, Mexico" stays one.
    const regions = inPart.filter((f) => f.m.type === "region" && f.m.one).map((f) => (f.m as { countries: string[] }).countries[0]);
    // "San Salvador, Panama, Panama": the same country again after it is still one address, not a list going on.
    const listGoesOn = found.some((g) => g.part > pi && !(g.m.type === "region" && g.m.one && regions.includes(g.m.countries[0])));
    const foreignCountry = first?.type === "region" && first.one && townCountries.length > 0 && !regions.some((c) => townCountries.includes(c)) && (listGoesOn || regions.length > 1);
    // "Dublin, IE, London, UK": a shared town name after a place that already has its country, and that cannot be in that
    // country, starts the next place (QA B round 4).
    const homonymAfterCountry = first?.type === "city" && first.homonym && !repeat && !!country && !first.countries.includes(country);
    // "Cañada, Ciudad Real, Castilla-La Mancha, ESP": a first part that is only a country word, before a town whose own state
    // or country follows, is that town's village, not a place of its own (QA B round 12).
    const villageWord = !groups.length && cur.length === 1 && !hasTown && !!country && first?.type === "city" &&
      found.some((g) => g.part > pi && ((g.m.type === "region" && g.m.one) || (g.m.type === "subname" && !g.m.shared)) && g.m.countries.some((c) => (first as { countries: string[] }).countries.includes(c)));
    if (cur.length && first && !villageWord && ((startsTown && (hasTown || country)) || otherState || townState || awayFromShared || foreignCountry || homonymAfterCountry)) close();
    cur.push(p);
    for (const f of inPart) {
      if (f.m.type === "city") {
        // A shared town name ("Cambridge, Boston, MA") does not open a place of its own: the next town reads with it.
        if (!f.m.homonym) hasTown = true;
        towns.push(f.words.map((w) => w.low).join(" "));
        // A German town from the long list never splits a place ("Wildbad 8, 9323 Neumarkt, Österreich"; QA B round 10),
        // nor does a street named after a town ("5054 Delhi Pike, Cincinnati, OH"; QA B round 13).
        if (!f.m.weak && !f.m.street) townCountries.push(...f.m.countries);
      }
      if (f.m.type === "region" && f.m.one) country = f.m.countries[0];
      // A country code its town backs ("Dublin, IE") gives the place its country too.
      if (f.m.type === "code" && isoCodes().has(f.m.code) && townCountries.includes(f.m.code)) country = f.m.code;
    }
  });
  groups.push(cur);
  return groups.length < 2 ? [seg] : groups.map((g) => g.map((p) => p.text).join(", "));
}

/** One spelling for the Democratic Republic of the Congo ("Congo (Democratic Republic of the)", "Rép démocratique du Congo"). */
const DRC_RE = /\bCongo\s*(?:\(\s*(?:the\s+)?Democratic\s+Republic\s+of(?:\s+the)?\s*\)|,\s*(?:the\s+)?Democratic\s+Republic\s+of(?:\s+the)?(?=\s*(?:$|[;|,])))|\bR[ée]p(?:ublique|\.)?\s+d[ée]mocratique\s+du\s+Congo\b|\bDemocratic\s+Republic\s+of\s+(?:the\s+)?Congo\b/gi;

const PREFIX_RE = /^\s*([A-Z]{2}) ?- ?(?=\p{L})/u;
const regionNames = () => new Intl.DisplayNames(["en"], { type: "region" });
/** A "XX-…" piece whose prefix is that country by itself: a state code of XX next ("CA-ON-WATERLOO") or a town of XX in it. */
function prefixBacked(piece: string, code: string): boolean {
  // Words run together are read apart ("IL-TiratCarmel"). QA B round 8.
  const rest = piece.replace(PREFIX_RE, "").replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2");
  const next = /^([A-Z]{2,3})(?:-|\s|$)/.exec(rest)?.[1];
  if (next && subdivisionCountries(next).includes(code)) return true;
  const words = norm(rest).split(" ").filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    for (let n = Math.min(MAX_CITY_WORDS, words.length - i); n >= 1; n--) {
      const c = cityCountries(words.slice(i, i + n).join(" "));
      if (c && !c.homonym && c.countries.includes(code)) return true;
    }
  }
  // A town of that country spelled with one letter off right after the prefix ("AR-Bueno Aires-…"; QA B round 10).
  const lead = norm(rest.split(/\s*[-–—~,]\s*/)[0] ?? "");
  return lead.length >= 6 && townNamesOf(code).some((t) => t.length >= 6 && oneEditApart(lead, t));
}

/** Whether two words are at most one insertion, deletion or substitution apart. */
function oneEditApart(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/**
 * Country prefixes some ATS write before each place ("CA-ON-WATERLOO-440 ~ …", "CO-Villavicencio-…, EC-Pichincha-Quito-…"):
 * the prefix is the country of its place when that place backs it (prefixBacked) or when the line writes several places that
 * way and one of them is backed. Each prefixed place becomes its own location with the country written out; the text is
 * unchanged otherwise. "US-" is left alone (read as the US already), and so are prefixes that are English words or tiny
 * countries ("VA-Richmond" is not the Vatican). QA B round 3.
 */
const prefixOf = (piece: string) => {
  const code = PREFIX_RE.exec(piece)?.[1];
  return code && code !== "US" && !WORD_CODES.has(code) && !TINY.has(code) && isoCodes().has(code) ? code : null;
};
/** The country prefixes of a line that count (see expandCountryPrefixes); empty when none does. */
export function countryPrefixes(text: string): string[] {
  const prefixed = text.split(/\s*[,;|]\s*/).filter((x) => prefixOf(x));
  const backed = prefixed.filter((x) => prefixBacked(x, prefixOf(x)!));
  if (!backed.length) return [];
  // An unbacked prefix joins only when it cannot be a US, Canadian or Australian state ("CO - Madrid" stays as written;
  // "MX-CMP-CIUDAD DEL CARMEN" next to a backed "CO-Villavicencio" is Mexico).
  const ok = (x: string) => backed.includes(x) || !subdivisionCountries(prefixOf(x)!).some((c) => c === "US" || c === "CA" || c === "AU");
  return [...new Set(prefixed.filter(ok).map((x) => prefixOf(x)!))];
}
export function expandCountryPrefixes(text: string): string {
  const accepted = countryPrefixes(text);
  if (!accepted.length) return text;
  const pieces = text.split(/\s*[,;|]\s*/).filter(Boolean);
  const dn = regionNames();
  const groups: { code: string | null; pieces: string[] }[] = [];
  for (const piece of pieces) {
    const raw = prefixOf(piece);
    const code = raw && accepted.includes(raw) ? raw : null;
    // A piece with a prefix of its own that does not count still starts its own place ("NL - Panningen | BE - Tongeren": BE
    // is an English word, so it is not expanded, but Tongeren is not in the Netherlands; QA B round 12).
    if (code || !groups.length || PREFIX_RE.test(piece)) groups.push({ code, pieces: [code ? piece.replace(PREFIX_RE, "") : piece] });
    else groups[groups.length - 1].pieces.push(piece);
  }
  return groups.map((g) => [...g.pieces, ...(g.code ? [dn.of(g.code) ?? g.code] : [])].join(", ")).join("; ");
}

const CA_SITE_RE = /^\s*CA\s*-\s*(.+?)\s*\((ON|BC|PQ|QC|AB|MB|NS|NB|SK|NL|PE|NT|YT|NU)[A-Z0-9]{2,4}\)(.*)$/;
const TOWN_SUB_ISO_RE = /^([^,;|()]+?)-([A-Z]{2,3})-([A-Z]{2})$/;
/**
 * Line forms some ATS write, put in the usual "Town, State, Country" order before reading (QA B round 4):
 *  - Canadian site codes: "CA - CALEDON HUB (ONCND)", "CA - BLAINVILLE (PQBLA)" (province + site letters) → Canada;
 *  - "Etobicoke-ON-CA": town, a state code of the country, the country code;
 *  - unbalanced parentheses separate places ("Ireland (Remote, New York, NY (Remote, United Kingdom"); empty "( )" goes.
 */
/** Site codes written with underscores ("MA_REN_RTE MELLOUSSA") read as the dash form ("MA - REN RTE MELLOUSSA"). QA B round 8. */
export function underscoreForm(text: string): string {
  if (!text.includes("_")) return text;
  return text.replace(/(^|[;|]\s*)([A-Z]{2})_(?=[A-Z0-9])/g, "$1$2 - ").replace(/(?<=[\p{L}\p{N}])_(?=[\p{L}\p{N}])/gu, " ");
}
const ANTILLES_RE = /\b(?:netherlands|dutch)\s+antilles\b|\bantillas\s+neerlandesas\b/gi;
const ANTILLES_PLACE_RE = /\b(?:bonaire|kralendijk|sint\s+eustatius|st\.?\s+eustatius|saint\s+eustatius|saba|cura[cç]ao|willemstad|sint\s+maarten|st\.?\s+maarten|philipsburg|BQ|CW|SX)\b/i;

export function normalizeLine(text: string): string {
  let t = underscoreForm(text).replace(/\(\s*\)/g, " ");
  if ((t.match(/\(/g)?.length ?? 0) !== (t.match(/\)/g)?.length ?? 0)) t = t.replace(/\s*[()]\s*/g, "; ");
  const dn = regionNames();
  return t
    .split(/(\s*[;|]\s*)/)
    .map((piece) => {
      const site = CA_SITE_RE.exec(piece);
      if (site) return `${site[1]}, ${site[2] === "PQ" ? "QC" : site[2]}, Canada${site[3]}`;
      // "Kralendijk, Bonaire, Netherlands Antilles": the island names the country; the old federation adds none (QA B round 13c).
      if (ANTILLES_RE.test(piece) && ANTILLES_PLACE_RE.test(piece)) piece = piece.replace(ANTILLES_RE, " ").replace(/\s*,\s*(?=,|$)/g, "");
      const tsi = TOWN_SUB_ISO_RE.exec(piece.trim());
      if (tsi && SUBDIVISION_CODES[tsi[3]]?.includes(tsi[2])) return `${tsi[1]}, ${tsi[2]}, ${dn.of(tsi[3]) ?? tsi[3]}`;
      return piece;
    })
    .join("");
}

/** One place in the text that can mean a stored code, and whether the reading explains it as something else. */
export type CodeSupport = { kind: "name" | "state" | "town" | "token" | "subtoken"; explained: boolean };

/**
 * Where the text could back a stored country code, and for each, whether the reading of the text proves it means something
 * else (QA B round 4: the backfill and the role pages may drop a stored country only when the text explains it away):
 *  - "name": the country named ("Lebanon", "Georgia"), explained only when the name is itself a town or state of `primary`
 *    and a state of `primary` follows it ("Lebanon, IN"); "Canada, Washington" and "Peru, Amazonas" keep the named country
 *    (QA B round 5: never drop a country the text names);
 *  - "state": a state or province of that country by name ("Ontario"), explained only when the name is also a town of
 *    `primary` and a state of `primary` follows it ("Ontario, CA 91761"); "Remote · Ontario, United States" keeps Canada;
 *  - "town": a town of that country ("Athens", "Dublin", "Toronto"), explained when the town also exists in `primary` and a
 *    state of `primary` follows it ("Athens, GA", "Dublin, CA"); "Athens, United Kingdom" and "Toronto, New York" stay;
 *  - "token": the code itself ("NC", "CO", "CA"), explained when it is a state of `primary` that something confirms (below),
 *    or, when it is not the last place of its location, when the text without it still reads `primary` ("US-MA-Boston");
 *  - "subtoken": a state code of that country ("NL" for Canada, Stapply's Newfoundland), explained when `primary` is that
 *    code read as a country ("Zwolle, NL, 8041AH"), or a confirmed state reading of it; "Store 381 - Rome - Rome, GA" keeps
 *    the United States.
 * A code that is both a country and a state ("MA", "CO", "TN", "PA", "GA") is read as the state only when confirmed (QA B
 * round 5): the town (or state name) before it is a known place of `primary` and not of the code's own country
 * ("Philadelphia, PA", "Indore MP", "Sharjah, SH"), or the same line names `primary` or one of its states that is not also a country code ("Remote - IA;
 * Remote - NE", "Elmshorn, SH, Germany"), or a US ZIP follows it ("MA 02108"). Tiny territories (Montserrat, Cayman Islands,
 * Macao, Saint Helena…) give way to a main state reading ("Gulfport, MS") or to a town of `primary` ("Sharjah, SH"). Otherwise the stored country stands ("Kenitra, MA, 14000",
 * "Neiva, CO", "Siliana, TN, 6100", "Los Angeles, Bio Bio, CL").
 */
export function storedCodeSupport(raw: string, code: string, primary: string): CodeSupport[] {
  // Prefixes are not expanded here: "MA-Casablanca" must still show the "MA" token a loader may have read as Massachusetts.
  const text = normalizeLine((raw ?? "").trim().replace(DRC_RE, "DR Congo"));
  const out: CodeSupport[] = [];
  const iso = isoCodes();
  const nameOf = (f: Found) => f.words.map((w) => w.low).join(" ");
  const stateOf = (g: Found, c: string) =>
    (g.m.type === "code" && subdivisionCountries(g.m.code).some((x) => x === c && subWeight(x, (g.m as { code: string }).code) >= 40)) ||
    (g.m.type === "subname" && g.m.countries.includes(c));
  const without = (token: string) => {
    const p = parseLocation((raw ?? "").replace(new RegExp(`\\b${token}\\b`, "g"), " "));
    return Array.isArray(p.countries) && p.countries.includes(primary);
  };
  const townOf = (name: string, c: string) => !!cityCountries(name)?.countries.includes(c);
  // Words in parentheses count too: "Remote · (Canada), US" names Canada.
  const scans = segmentsOf(text).map((seg) => scanParts(partsOf(seg), seg, true));
  // The line itself says `primary`: its name, or a state of it that is not also a country code or a shared name.
  const lineSays =
    !!primary &&
    (scans.some(({ found }) =>
      found.some(
        (g) =>
          (g.m.type === "region" && g.m.one && g.m.countries[0] === primary) ||
          // A state name of `primary`, shared or not, that is not one of the code's own country ("North Georgia … , GA").
          (g.m.type === "subname" && g.m.countries.includes(primary) && !g.m.countries.includes(code)) ||
          (g.m.type === "code" && g.m.code !== code && !iso.has(g.m.code) && subdivisionCountries(g.m.code).some((c) => c === primary && subWeight(c, (g.m as { code: string }).code) >= 40)),
      ),
    ) ||
      (primary === "US" && hasStateZip(text)) ||
      // US place patterns next to a US state code (Pedro 2026-12-05): "Brunswick - Glynn County, GA", "Fort Gordan - Augusta, GA".
      (primary === "US" && /\b\p{Lu}[\p{L}.'-]*\s+County\b|\bFort\s+\p{Lu}/u.test(text)));
  const geo = scans.map(({ parts, found }) => {
    const before = (f: Found) => found.filter((g) => g.part < f.part || (g.part === f.part && g.word < f.word));
    /** The place before f (a town, or a state by name) is a place of `primary` and not of the code's own country `c`. */
    const placeBeforeSays = (f: Found, c: string) => {
      const town = before(f).filter((g) => g.m.type === "city" || (g.m.type === "subname" && !g.m.shared)).pop();
      return !!town && (town.m.type === "city" || town.m.type === "subname") && town.m.countries.includes(primary) && !town.m.countries.includes(c);
    };
    return { parts, found, before, placeBeforeSays };
  });
  // A state code confirmed by its town once is confirmed everywhere in the line ("Crete, NE & Lincoln, NE").
  const confirmedCodes = new Set(geo.flatMap(({ found, placeBeforeSays }) => found.filter((f) => f.m.type === "code" && placeBeforeSays(f, (f.m as { code: string }).code)).map((f) => (f.m as { code: string }).code)));
  for (const { parts, found, placeBeforeSays } of geo) {
    // The next place after f in a later part, skipping the same name again ("Athens, Athens, GA").
    const nextPlace = (f: Found) => {
      for (let pi = f.part + 1; pi < parts.length; pi++) {
        const g = found.find((x) => x.part === pi);
        if (g && nameOf(g) !== nameOf(f)) return g;
      }
      return undefined;
    };
    const hasWordsBefore = (f: Found) => parts.slice(0, f.part).some((pp) => pp.words.some((w) => !isFiller(w))) || parts[f.part].words.slice(0, f.word).some((w) => !isFiller(w));
    // Last place of its location: nothing found after it (postcodes and numbers do not count).
    const trailing = (f: Found) => hasWordsBefore(f) && !found.some((g) => g.part > f.part || (g.part === f.part && g.word > f.word));
    // A country this location names outright that has the code as a state ("Lübeck, SH, Germany, Schenkenberg, BB, Germany":
    // Brandenburg, not Barbados; QA B round 6).
    const namedHere = (c: string) => found.some((g) => g.m.type === "region" && g.m.one && g.m.countries[0] !== c && subdivisionCountries(c).includes(g.m.countries[0]) && !(g.words.length === 1 && g.words[0].raw === c));
    /** `c` read as a state of `primary` is confirmed (see above). */
    const confirmedState = (f: Found, c: string) => {
      if (!primary || !subdivisionCountries(c).includes(primary)) return false;
      if (TINY.has(c) && subWeight(primary, c) >= 40) return true;
      return placeBeforeSays(f, c) || confirmedCodes.has(c) || lineSays;
    };
    for (const f of found) {
      const m = f.m;
      if ((m.type === "region" && m.one && m.countries[0] === code) || (m.type === "subname" && m.shared && m.countries.includes(code))) {
        const nx = nextPlace(f);
        const name = nameOf(f);
        const placeOfPrimary = townOf(name, primary) || COUNTRY_NAMED_STATES[name] === primary || (m.type === "subname" && m.countries.includes(primary));
        out.push({ kind: "name", explained: !!primary && primary !== code && placeOfPrimary && !!nx && stateOf(nx, primary) });
      } else if (m.type === "subname" && !m.shared && m.countries.includes(code)) {
        const nx = nextPlace(f);
        out.push({ kind: "state", explained: !!primary && primary !== code && !m.countries.includes(primary) && townOf(nameOf(f), primary) && !!nx && stateOf(nx, primary) });
      } else if (m.type === "city" && m.countries.includes(code)) {
        const nx = nextPlace(f);
        // "New London, NH": the town after "New" is another place, read as such when the line reads elsewhere (QA B round 11).
        out.push({ kind: "town", explained: !!primary && ((m.countries.includes(primary) && !!nx && stateOf(nx, primary)) || (!!f.afterNew && primary !== code)) });
      } else if (m.type === "code" && m.code === code) {
        // A tiny territory's code after a town of `primary` is that town's abbreviation, not the territory ("Sharjah, SH").
        const tinyAfterTown = TINY.has(code) && placeBeforeSays(f, code);
        out.push({ kind: "token", explained: !!primary && primary !== code && (confirmedState(f, code) || tinyAfterTown || namedHere(code) || (!trailing(f) && subdivisionCountries(code).length > 0 && without(code))) });
      } else if (m.type === "code" && subdivisionCountries(m.code).includes(code)) {
        // Removing a state code proves nothing when it can only be that state ("Victoria, BC - Sunrise of Victoria": British
        // Columbia is Canada); only a code that is also a country may be a misread token (QA B round 7).
        out.push({ kind: "subtoken", explained: !!primary && (primary === m.code || confirmedState(f, m.code) || (!trailing(f) && iso.has(m.code) && without(m.code))) });
      }
    }
  }
  // "Atlanta, Ga": a code written in mixed case after a known town of `primary` (not of the code's own country) that has it as
  // a main state (Pedro 2026-12-05). The scan does not see mixed-case codes, so they are read here.
  if (primary && primary !== code) {
    for (const m of text.matchAll(/(?:^|[;|·,]|\s[-–]\s)\s*([^,;|·]+?)\s*,\s*([A-Z][a-z]|[a-z][A-Z]|[a-z]{2})\.?\s*(?=$|[,;|·]|\s\d)/g)) {
      const t = m[2].toUpperCase();
      if (t !== code && !subdivisionCountries(t).includes(code)) continue;
      const town = cityCountries(norm(m[1]));
      const main = subdivisionCountries(t).some((c) => c === primary && subWeight(c, t) >= 40);
      out.push({ kind: t === code ? "token" : "subtoken", explained: main && ((!!town?.countries.includes(primary) && !town.countries.includes(t)) || lineSays) });
    }
  }
  return out;
}

/**
 * Postcode shapes of countries whose code is also a US, Canadian or Australian state code, only where the shape can never
 * be a US ZIP (QA B round 8, Pedro): four digits, six or seven digits, "017 01", "B1617AAA". Countries with five-digit
 * postcodes (MA, LA, ID, ME, SD, PE, SA, MN…) need a known town; a ZIP out of the state's range is never evidence for
 * them ("Chelsea, MA 12150", "Remote - LA 90001" stay US). Germany is the exception: its postcode regions are known.
 */
const POSTCODE_SHAPE: Record<string, RegExp> = {
  AL: /^\d{4}$/, AR: /^(?:\d{4}|[A-Z]\d{4}[A-Z]{3})$/, AZ: /^(?:AZ ?)?\d{4}$/, CO: /^\d{6}$/, IL: /^\d{7}$/, IN: /^\d{6}$|^\d{3} \d{3}$/,
  MD: /^(?:MD-?)?\d{4}$/, NE: /^\d{4}$/, PA: /^\d{4}$/, SK: /^\d{3} \d{2}$/, TN: /^\d{4}$/,
  // German postcodes (QA B round 10, Pedro): a used postcode region (no 00, 05, 11, 43, 62; at most 99998) and never a
  // Delaware ZIP (197–199). Still no evidence when a known US town is in the line ("Newark, DE 07102").
  DE: /^(?!00|05|11|43|62|19[7-9]|99999)\d{5}$/,
};
/**
 * Positive evidence that `code` in this line is the country, not a state of `primary`: a known town of that country, or a
 * postcode of its shape written right after the code ("Siliana, TN, 6100"), never a store, suite or unit number
 * ("York, PA #0063", "Malvern, PA, Suite 1200") or a number further on ("CO Falcon - 120030"). Never when a known town of
 * `primary` is in the line.
 */
export function countryCodeEvidence(raw: string, code: string, primary: string): boolean {
  const text = normalizeLine((raw ?? "").trim());
  let evidence = false;
  for (const seg of segmentsOf(text)) {
    const { found } = scanSegment(seg);
    for (const f of found) {
      if (f.m.type !== "city") continue;
      if (f.m.countries.includes(primary)) return false;
      if (f.m.countries.includes(code)) evidence = true;
    }
    const shape = POSTCODE_SHAPE[code];
    if (!shape) continue;
    // The code, an optional comma, then the postcode closing its part.
    for (const m of seg.matchAll(new RegExp(`\\b${code}\\b,?\\s*((?:[A-Z]{2}-? ?)?\\d[\\d ]{2,7}\\d|[A-Z]\\d{4}[A-Z]{3})(?=\\s*(?:[,;]|$))`, "g"))) {
      if (shape.test(m[1].trim())) evidence = true;
    }
  }
  return evidence;
}

/**
 * QA B round 12 (Pedro): the role page and the backfill never replace a stored country by another without strong evidence.
 * True when the line writes a state code of the stored country ("SC" Santa Catarina for a stored BR, "WA" for AU, "AL" for
 * the US) and nothing in that location shows the code belongs to `primary` instead:
 *  - a known town of `primary` (not of the stored country, not a small German place) right before or right after the code
 *    ("Zwolle, NL", "GA-Port Gentil"), or the code written as a "XX-" country prefix ("IN-Bangalore");
 *  - `primary` named outright before the code, or in the part right after a place and its code ("Perth, WA, Australia");
 *  - the code is `primary`'s own country code with its postcode shape or towns and no town of the stored country
 *    ("Eiche, DE, 16356").
 * A ZIP of that state after the code confirms a stored US ("Florence, AL 35630").
 */
export function storedStateStands(raw: string, stored: string, primary: string): boolean {
  if (!stored || !primary || stored === primary) return false;
  const text = normalizeLine((raw ?? "").trim().replace(DRC_RE, "DR Congo"));
  const prefixes = countryPrefixes(text);
  const pos = (g: Found) => g.part * 100 + g.word;
  const townOfPrimary = (g: Found | undefined) => !!g && g.m.type === "city" && !g.m.tiny && g.m.countries.includes(primary) && !g.m.countries.includes(stored);
  for (const seg of segmentsOf(text)) {
    const scanned = scanSegment(seg);
    const { found } = scanned;
    for (const f of found) {
      if (f.m.type !== "code") continue;
      const code = f.m.code;
      if (code === stored || !subdivisionCountries(code).includes(stored)) continue;
      if (stored === "US" && hasStateZip(seg, code)) return true;
      if (prefixes.includes(code)) continue;
      const earlier = found.filter((g) => pos(g) < pos(f));
      const before = earlier[earlier.length - 1];
      const after = found.find((g) => pos(g) > pos(f));
      const nextTown = after && after.part === f.part ? after : undefined;
      if (townOfPrimary(before) || townOfPrimary(nextTown)) continue;
      if (primary === "AR" && arProvinceBefore(scanned.parts, f)) continue;
      const named = (g: Found) => g.m.type === "region" && g.m.one && g.m.countries[0] === primary;
      if (earlier.some(named)) continue;
      if (before && after && named(after) && after.part === f.part + 1) continue;
      if (code === primary && after && named(after)) continue;
      if (code === primary && countryCodeEvidence(seg, primary, stored)) continue;
      return true;
    }
  }
  return false;
}

/** True when a location of the line is "<Argentine province>, AR" (QA B round 13). */
export function arProvinceLine(raw: string): boolean {
  const text = normalizeLine((raw ?? "").trim());
  return segmentsOf(text).some((seg) => {
    const { parts, found } = scanSegment(seg);
    return found.some((f) => arProvinceBefore(parts, f));
  });
}

/** Countries of a location written as a JSON array of two-letter codes, or null when it is not one. */
export function codeArrayCountries(raw: string): string[] | null {
  if (typeof raw !== "string" || !/^\s*\[\s*"[A-Za-z]{2}"(?:\s*,\s*"[A-Za-z]{2}")*\s*\]\s*$/.test(raw)) return null;
  const out: string[] = [];
  for (const [, c] of raw.matchAll(/"([A-Za-z]{2})"/g)) {
    const code = c.toUpperCase() === "UK" ? "GB" : c.toUpperCase();
    if (isoCodes().has(code) && !out.includes(code)) out.push(code);
  }
  return out;
}

/** The full reading of a location string. */
export function parseLocation(raw: string, opts: ParseOptions = {}): ParsedLocation {
  const text = typeof raw === "string" ? expandCountryPrefixes(normalizeLine(raw.trim().replace(DRC_RE, "DR Congo"))) : "";
  const hintCode = (opts.hint ?? "").trim().toUpperCase();
  const hintOk = /^[A-Z]{2}$/.test(hintCode) && hintCode !== "XX" ? (hintCode === "UK" ? "GB" : CANONICAL_CODE[hintCode] && hintCode !== "UK" ? "" : hintCode) : "";
  const hintW = opts.hintTrust === "ats" ? 90 : 8;
  const none: ParsedLocation = { countries: [], primary: "", region: null, locality: null, confidence: "none", ambiguous: false };
  if (!text) return hintOk ? { ...none, countries: [hintOk], primary: hintOk, confidence: "hint" } : none;
  // A location that is literally a JSON array of codes ('["KR","JP"]'): each valid ISO code is a country, the first leads,
  // invalid ones are ignored (QA B round 13, Pedro).
  const codeArray = codeArrayCountries(raw);
  if (codeArray) return codeArray.length ? { ...none, countries: codeArray, primary: codeArray[0], confidence: "explicit" } : none;

  const m = EXCLUDE_RE.exec(text);
  const head = m ? text.slice(0, m.index) : text;
  const excluded = m ? segmentsOf(text.slice(m.index + m[0].length)).flatMap((s) => resolveSegment(s, null).countries) : [];

  const segs = segmentsOf(head).flatMap(placesOf);
  const remoteLine = /\bremote\b/i.test(head);
  const results = segs.map((s, i) => resolveSegment(s, i === 0 && hintOk ? { code: hintOk, w: hintW } : null, remoteLine));
  // Bare codes take the country of the other locations when it has that state ("VA; MD; Bowie, MD, USA").
  const context = new Set(results.filter((r) => r.confidence !== "none" && !r.multi && r.countries.length <= 3).flatMap((r) => r.countries));
  let ambiguous = false;
  // A location that writes its country outright: by name, or as the code in the last place ("Santiago, …, CL").
  const lastToken = (seg: string) => (seg.replace(/[\s,.;]+$/, "").split(/[\s,]+/).pop() ?? "").toUpperCase();
  // Not in a list of states ("Remote · CT; Remote - MA; Remote - PA"): a bare code that is only a state rules it out.
  const stateList = results.some((r) => r.bare && !isoCodes().has(r.bare.code) && subdivisionCountries(r.bare.code).length > 0);
  const countryWritten = !stateList && results.some((r, i) => !r.bare && r.countries.length === 1 && (r.confidence === "explicit" || lastToken(segs[i]) === r.countries[0]));
  for (const r of results) {
    if (!r.bare) continue;
    const { code, nearRemote } = r.bare;
    const subs = subdivisionCountries(code);
    const fromContext = subs.find((c) => context.has(c));
    const isIso = isoCodes().has(code);
    if (fromContext) {
      r.countries = [fromContext];
      r.confidence = "subdivision";
      r.region = code;
    } else if (isIso && countryWritten && context.size > 0) {
      // "Santiago, …, CL; PE; CO; AR", "München, BY, DE; DE; AT": a bare country code listed after locations that write their
      // country outright is a country too, when it is not a state of any country the line shows (QA B round 6).
      r.countries = [code];
      r.confidence = "code";
    } else if (!isIso && subs.length && (subs.includes("US") || subs.includes("CA") || subs.includes("AU"))) {
      // TX, NY, ON, NSW: only a state reading among the usual forms.
      const c = subs.includes("US") ? "US" : subs.includes("CA") ? "CA" : "AU";
      if (!(c === "US" && WORD_CODES.has(code) && !nearRemote && code !== "OH" && code !== "HI")) {
        r.countries = [c];
        r.confidence = "subdivision";
        r.region = code;
      } else ambiguous = true;
    } else if (isIso && subs.includes("US") && nearRemote && !REMOTE_COUNTRY_FIRST.has(code)) {
      // "Remote-MO", "Remote, PA": a US state (Workday rule, now in the common parser).
      r.countries = ["US"];
      r.confidence = "subdivision";
      r.region = code;
    } else if (isIso && !WORD_CODES.has(code) && !TINY.has(code) && !subs.some((c) => c === "US" || c === "CA" || c === "AU")) {
      r.countries = [code];
      r.confidence = "code";
    } else if (subs.length || isIso) ambiguous = true;
  }
  // "BW | ET | NA | ZA": in a list of bare country codes, a small country's code is that country too when it is no US,
  // Canadian or Australian state (QA B round 10).
  if (!stateList && results.some((r) => r.bare && r.confidence === "code")) {
    for (const r of results) {
      if (!r.bare || r.countries.length) continue;
      const { code } = r.bare;
      if (isoCodes().has(code) && !WORD_CODES.has(code) && !subdivisionCountries(code).some((c) => c === "US" || c === "CA" || c === "AU")) {
        r.countries = [code];
        r.confidence = "code";
      }
    }
  }
  // "Lebanon, TN | Lebanon - West Main St": a later location that starts with the same name as an earlier one is that place
  // again (a store of the same town), not the country the bare name would be.
  const lead = (x: string) => norm(x.split(/,|\s[-–—]\s/)[0] ?? "");
  results.forEach((r, i) => {
    if (i === 0 || r.countries.length !== 1 || r.confidence !== "explicit" || !lead(segs[i]) || lead(segs[i]).split(" ").every((w) => FILLER.has(w))) return;
    const j = results.findIndex((e, k) => k < i && lead(segs[k]) === lead(segs[i]) && e.countries.length > 0 && !e.countries.includes(r.countries[0]) && e.confidence !== "none");
    if (j >= 0) Object.assign(r, { countries: [...results[j].countries], confidence: results[j].confidence, region: results[j].region });
  });
  // "FLORENCE | US-SC-FLORENCE, SC, US": a town read only by its name takes the country another location of the same line
  // gives that same town by a country or a state (QA B round 3).
  const padded = segs.map((x) => ` ${norm(x)} `);
  results.forEach((r, i) => {
    if (r.confidence !== "city" || !r.locality) return;
    const name = norm(r.locality);
    if (!name) return;
    const j = results.findIndex((e, k) => k !== i && (e.confidence === "explicit" || e.confidence === "subdivision") && e.countries.length === 1 && !e.multi && !r.countries.includes(e.countries[0]) && padded[k].includes(` ${name} `));
    if (j >= 0) Object.assign(r, { countries: [...results[j].countries], confidence: results[j].confidence, region: results[j].region });
  });
  // "Carlisle, WA | … South Perth, WA": a shared state code takes the country the other locations show without it.
  const solid = new Set(results.filter((r) => !r.codeAlts && r.confidence !== "none" && !r.multi).flatMap((r) => r.countries));
  for (const r of results) {
    if (!r.codeAlts || solid.has(r.countries[0])) continue;
    const alt = r.codeAlts.find((c) => solid.has(c));
    if (alt) r.countries = [alt];
  }
  // "Brazil; Canaã dos Carajás, PA": a state code after an unknown town, in a line that names outright a country having that
  // code as a state, is that country's state (Pará), not a state of another country (QA B round 6).
  const named = new Set(results.filter((r) => r.confidence === "explicit" && r.countries.length === 1 && !r.multi).map((r) => r.countries[0]));
  for (const r of results) {
    const code = r.region;
    if (r.confidence !== "subdivision" || r.countries.length !== 1 || !code || !/^[A-Z]{2,3}$/.test(code) || named.has(r.countries[0])) continue;
    const town = r.locality ? cityCountries(norm(r.locality)) : undefined;
    if (town?.countries.includes(r.countries[0])) continue;
    const to = subdivisionCountries(code).filter((c) => named.has(c));
    if (to.length === 1) r.countries = [to[0]];
  }
  // "Birmingham, AL, Montgomery, AL, Mobile, AL": one state code in one line is one state; places that read it as another
  // country's state take the country most of its places give (the first on a tie).
  const byCode = new Map<string, SegResult[]>();
  for (const r of results) if (r.region && /^[A-Z]{2,3}$/.test(r.region) && r.countries.length === 1 && !r.multi && (r.confidence === "subdivision" || r.confidence === "code")) byCode.set(r.region, [...(byCode.get(r.region) ?? []), r]);
  for (const [code, list] of byCode) {
    const tally = new Map<string, number>();
    for (const r of list) tally.set(r.countries[0], (tally.get(r.countries[0]) ?? 0) + 1);
    if (tally.size < 2) continue;
    const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
    if (!subdivisionCountries(code).includes(best)) continue;
    for (const r of list) r.countries = [best];
  }
  // Puerto Rico stays its own country, also when the line adds the United States ("Isabela, PR, US", "Carolina, PR, USA";
  // Pedro, QA B round 12): the US there is the territory's sovereign, not another place.
  results.forEach((r, i) => {
    if (!r.countries.includes("US") || r.countries.some((c) => c !== "US" && c !== "PR")) return;
    const parts = segs[i].split(",").map((x) => x.trim());
    // "Town, PR, US": Puerto Rico in the place's state slot, right before the United States (or closing the line).
    const isPr = (x: string) => /^(?:PR|Puerto Rico)(?:\s+\d{5}(?:-\d{4})?)?$/i.test(x) && x !== "pr";
    const isUs = (x: string) => /^(?:US|USA|U\.S\.A?\.?|United States(?: of America)?)$/i.test(x);
    const pr = parts.some((x, k) => k > 0 && isPr(x) && !isUs(parts[k - 1]) && (k === parts.length - 1 || (k === parts.length - 2 && isUs(parts[k + 1]))));
    const usStateName = parts.some((x) => !isPr(x) && subdivisionByName(norm(x)).some((d) => d.country === "US"));
    const otherState = parts.some((x) => /^[A-Z]{2}(?:\s+\d{5})?$/.test(x) && SUBDIVISION_CODES.US.includes(x.slice(0, 2)));
    if (pr && !otherState && !usStateName) Object.assign(r, { countries: ["PR"], region: null, lead: r.lead ? "PR" : r.lead });
  });
  const countries: string[] = [];
  for (const r of results) for (const c of r.countries) if (!countries.includes(c) && !excluded.includes(c)) countries.push(c);
  const worldwide = results.some((r) => r.worldwide);
  if (!countries.length) {
    if (worldwide) {
      return { ...none, countries: excluded.length ? [...isoCodes()].filter((c) => !excluded.includes(c)) : "worldwide", locality: null };
    }
    // Nothing in the text: a source country fills the blank unless the text was an undecided state code.
    if (hintOk && !ambiguous) return { ...none, countries: [hintOk], primary: hintOk, confidence: "hint", locality: results[0]?.locality ?? null };
    return { ...none, ambiguous, locality: results[0]?.locality ?? null };
  }
  const first = results.find((r) => r.countries.length > 0)!;
  const primary = first.multi ? "" : (first.lead ?? first.countries[0]);
  // The primary country leads the list: stores keep "the first country" as the role's country.
  if (primary && countries[0] !== primary && countries.includes(primary)) {
    countries.splice(countries.indexOf(primary), 1);
    countries.unshift(primary);
  }
  const firstWithLocality = results.find((r) => r.locality && r.countries.includes(primary)) ?? first;
  return {
    countries,
    primary: excluded.includes(primary) ? "" : primary,
    region: first.locality || firstWithLocality === first ? first.region : (firstWithLocality.region ?? first.region),
    locality: firstWithLocality.locality,
    confidence: first.confidence,
    ambiguous,
    unread: results.filter((r) => !r.countries.length && !r.worldwide && !r.bare && r.locality).length,
  };
}
