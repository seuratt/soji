import { CANONICAL_CODE, canonicalCode, countryCode } from "@/lib/location";
import type { MarketJob } from "./types";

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

/** Region words as people write them in job posts. Lowercase, punctuation already replaced by spaces. */
const REGIONS: Record<string, string[]> = {
  europe: EUROPE,
  "european union": EU27,
  eu: EU27,
  eea: EEA,
  emea: [...EUROPE, ...MIDDLE_EAST, ...AFRICA],
  "north america": ["US", "CA"],
  "latin america": LATAM,
  latam: LATAM,
  "latin america and the caribbean": LATAM,
  "south america": SOUTH_AMERICA,
  americas: ["US", "CA", ...LATAM],
  "the americas": ["US", "CA", ...LATAM],
  apac: [...ASIA, ...OCEANIA],
  "asia pacific": [...ASIA, ...OCEANIA],
  asia: ASIA,
  oceania: OCEANIA,
  africa: AFRICA,
  "middle east": MIDDLE_EAST,
  mena: [...MIDDLE_EAST, ...codes("DZ LY MA MR TN SD")],
  nordics: codes("DK FI IS NO SE"),
  nordic: codes("DK FI IS NO SE"),
  dach: codes("DE AT CH"),
  benelux: codes("BE NL LU"),
  "western europe": codes("AT BE FR DE IE LU NL CH GB PT ES IT"),
  "eastern europe": codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT"),
  iberia: ["PT", "ES"],
  "southern europe": codes("PT ES IT GR MT CY HR SI"),
  "central europe": codes("AT CZ DE HU LI PL SK SI CH"),
  "central and eastern europe": codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT AT"),
  cee: codes("BG CZ HU PL RO SK UA BY MD RS HR SI EE LV LT AT"),
  "european economic area": EEA,
  "british isles": codes("GB IE"),
  uk: ["GB"],
  "united kingdom": ["GB"],
  "great britain": ["GB"],
  britain: ["GB"],
  england: ["GB"],
  scotland: ["GB"],
  wales: ["GB"],
  "northern ireland": ["GB"],
  us: ["US"],
  usa: ["US"],
  "united states": ["US"],
  "united states of america": ["US"],
};

/** Cities as they appear in ATS location fields (a remote role "in Lisbon" is hired in Portugal). */
const CITIES: Record<string, string> = {
  ...cityMap("PT", "lisbon, lisboa, porto, braga, coimbra, faro"),
  // APP-553 QA I12: Brazilian cities that start with a Portuguese city's name ("Porto Alegre" read as Porto, PT). The longest
  // phrase wins in scanPlaces, so these take precedence over "porto".
  ...cityMap("BR", "porto alegre, porto velho, porto seguro"),
  ...cityMap("ES", "madrid, barcelona, valencia, seville, sevilla, malaga, bilbao"),
  ...cityMap("DE", "berlin, munich, hamburg, frankfurt, cologne, stuttgart, dusseldorf"),
  ...cityMap("GB", "london, manchester, edinburgh, bristol, glasgow, leeds, belfast, cardiff"),
  ...cityMap("FR", "paris, lyon, marseille, toulouse, nantes, bordeaux, lille"),
  ...cityMap("NL", "amsterdam, rotterdam, utrecht, eindhoven"),
  ...cityMap("IE", "dublin, cork, galway"),
  ...cityMap("BE", "brussels, antwerp"),
  ...cityMap("AT", "vienna"),
  ...cityMap("CH", "zurich, geneva, lausanne"),
  ...cityMap("SE", "stockholm, gothenburg"),
  ...cityMap("DK", "copenhagen"),
  ...cityMap("NO", "oslo"),
  ...cityMap("FI", "helsinki"),
  ...cityMap("PL", "warsaw, krakow, wroclaw, gdansk"),
  ...cityMap("CZ", "prague, brno"),
  ...cityMap("HU", "budapest"),
  ...cityMap("RO", "bucharest, cluj"),
  ...cityMap("BG", "sofia"),
  ...cityMap("GR", "athens"),
  ...cityMap("IT", "rome, milan, turin"),
  ...cityMap("EE", "tallinn"),
  ...cityMap("LV", "riga"),
  ...cityMap("LT", "vilnius"),
  ...cityMap("UA", "kyiv, kiev"),
  ...cityMap("RS", "belgrade"),
  ...cityMap("HR", "zagreb"),
  ...cityMap("US", "san francisco, los angeles, seattle, austin, boston, chicago, denver, atlanta, miami, san diego, portland, brooklyn, nyc"),
  ...cityMap("CA", "toronto, vancouver, montreal, ottawa, calgary"),
  ...cityMap("AU", "sydney, melbourne, brisbane"),
  ...cityMap("IN", "bangalore, bengaluru, mumbai, delhi, hyderabad, pune"),
  ...cityMap("BR", "sao paulo, rio de janeiro"),
  ...cityMap("MX", "mexico city,"),
  ...cityMap("AR", "buenos aires,"),
  ...cityMap("CO", "bogota, medellin"),
  ...cityMap("IL", "tel aviv,"),
  ...cityMap("AE", "dubai, abu dhabi"),
  ...cityMap("ZA", "cape town, johannesburg"),
  ...cityMap("NG", "abuja"),
  ...cityMap("KE", "nairobi"),
  ...cityMap("JP", "tokyo"),
};

function cityMap(code: string, names: string): Record<string, string> {
  return Object.fromEntries(names.split(",").map((n) => n.trim()).filter(Boolean).map((n) => [n, code]));
}

const COUNTRY_ALIASES: Record<string, string> = {
  turkey: "TR", turkiye: "TR", russia: "RU", "south korea": "KR", korea: "KR", vietnam: "VN", "czech republic": "CZ", czechia: "CZ",
  "ivory coast": "CI", macedonia: "MK", "north macedonia": "MK", holland: "NL", brasil: "BR", deutschland: "DE", uae: "AE",
  "hong kong": "HK", taiwan: "TW", "cabo verde": "CV", "cape verde": "CV", swaziland: "SZ", burma: "MM",
};

const US_STATES = new Set([
  ...codes("alabama alaska arizona arkansas california colorado connecticut delaware florida hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts"),
  ...codes("michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming"),
  "new hampshire", "new jersey", "new mexico", "new york", "north carolina", "north dakota", "rhode island", "south carolina", "south dakota", "west virginia",
]);

/** Words that are also common names or US states: never taken as a country on their own. */
const AMBIGUOUS_WORDS = new Set(["georgia", "jersey", "chad", "guinea"]);
/** Two-letter uppercase tokens that are also US states or English words. */
const AMBIGUOUS_CODES = new Set(codes("CA AL AR CO DE GA IL LA MA MD MN MT NE PA SC SD TN IN ID IS NO ME OR AS TO SO BE AM AT BY DO IF ON UP OK HE WE MY US NA SA"));
const WORLD_WORDS = new Set(["worldwide", "anywhere", "global", "globally", "everywhere", "world"]);
const EXCLUDE_RE = /\b(?:except(?:\s+for)?|excluding|excl|outside(?:\s+of)?|other\s+than|not\s+in|but\s+not|without)\b/i;

let allCodesCache: string[] | null = null;
function allCodes(): string[] {
  if (allCodesCache) return allCodesCache;
  const dn = new Intl.DisplayNames(["en"], { type: "region" });
  const out: string[] = [];
  for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      try {
        const n = dn.of(a + b);
        // Old codes (FX, SU, YU…) share a name with the current one and must never be emitted (QA FINAL_2 F-1).
        if (n && n !== a + b && !CANONICAL_CODE[a + b]) out.push(a + b);
      } catch {
        /* not a region code */
      }
    }
  }
  allCodesCache = out;
  return out;
}

function nameToCode(phrase: string): string | undefined {
  return COUNTRY_ALIASES[phrase] ?? countryCode(phrase);
}

type Scan = { places: string[]; worldwide: boolean };

/** Greedy longest-phrase scan of a text for regions, countries, US states and worldwide words. */
function scanPlaces(text: string): Scan {
  const cleaned = text.replace(/\bu\.\s?s\.(?:\s?a\.)?/gi, " US ").replace(/[.]/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ");
  const words = cleaned.split(/\s+/).filter(Boolean);
  const places = new Set<string>();
  let worldwide = false;
  for (let i = 0; i < words.length; ) {
    let hit = 0;
    for (let n = Math.min(5, words.length - i); n >= 1 && !hit; n--) {
      const slice = words.slice(i, i + n);
      const phrase = slice.join(" ").toLowerCase();
      const found = lookup(phrase, slice, words.length);
      if (found) {
        found.forEach((c) => places.add(c));
        hit = n;
      }
    }
    if (hit) i += hit;
    else {
      if (WORLD_WORDS.has(words[i].toLowerCase())) worldwide = true;
      i++;
    }
  }
  return { places: [...places], worldwide };
}

function lookup(phrase: string, slice: string[], totalWords: number): string[] | undefined {
  if (REGIONS[phrase]) {
    // "us" in lower case is the pronoun unless the location is just that.
    if (phrase === "us" && slice[0] !== "US" && totalWords > 3) return undefined;
    return REGIONS[phrase];
  }
  if (slice.length === 1 && AMBIGUOUS_WORDS.has(phrase)) return undefined;
  if (slice.length === 1 && /^[A-Z]{2}$/.test(slice[0])) {
    if (AMBIGUOUS_CODES.has(slice[0])) return undefined;
    const code = canonicalCode(slice[0]);
    return allCodes().includes(code) ? [code] : undefined;
  }
  if (US_STATES.has(phrase)) return ["US"];
  const code = nameToCode(phrase) ?? CITIES[phrase];
  return code ? [code] : undefined;
}

function resolveSegment(seg: string): Scan {
  const outside = seg.replace(/\([^)]*\)/g, " ");
  const first = scanPlaces(outside);
  if (first.places.length > 0 || first.worldwide) return first;
  const inside = [...seg.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join(" ");
  return inside ? scanPlaces(inside) : first;
}

/**
 * ISO codes a remote job is open to, from its location text. "worldwide" only when the text says so.
 * Regions expand to member countries; unknown or ambiguous text gives [] (never worldwide).
 */
export function countriesFromLocation(raw: string): string[] | "worldwide" {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) return [];
  const m = EXCLUDE_RE.exec(text);
  const head = m ? text.slice(0, m.index) : text;
  const excluded = m ? scanPlaces(text.slice(m.index + m[0].length)).places : [];
  const scan = resolveSegment(head);
  if (scan.places.length > 0) return scan.places.filter((c) => !excluded.includes(c));
  if (!scan.worldwide) return [];
  return excluded.length > 0 ? allCodes().filter((c) => !excluded.includes(c)) : "worldwide";
}

/** Union of several eligibility results; one "worldwide" makes the whole worldwide. */
export function mergeCountries(parts: (string[] | "worldwide")[]): string[] | "worldwide" {
  if (parts.includes("worldwide")) return "worldwide";
  return [...new Set(parts.flat())];
}

/** Country names from a structured field (Himalayas lists them one by one). */
export function countriesFromNames(names: string[]): string[] | "worldwide" {
  return mergeCountries(
    names.map((n) => {
      const code = nameToCode(n.trim().toLowerCase());
      return code ? [code] : countriesFromLocation(n);
    }),
  );
}

/**
 * Can someone who chose these countries apply? Worldwide jobs: yes. Restricted jobs: only when one chosen country is listed.
 * `anywhere` (the person chose "anywhere") with no country of their own only fits worldwide jobs, because a
 * restricted job would need them to prove where they live.
 */
export function isOpenTo(job: Pick<MarketJob, "countries">, countries: string[], anywhere: boolean): boolean {
  if (job.countries === "worldwide") return true;
  if (anywhere && countries.length === 0) return false;
  return countries.some((c) => job.countries.includes(c));
}
