/**
 * Filters for Tech & Startups (Pedro, 2026-11-25: same kind of filters as the referral job list).
 * Area from the role title; regions from the countries the posting names. Computed at crawl time and stored.
 */
export const TECH_AREAS = ["engineering", "data", "product", "sales", "operations", "support", "other"] as const;
export type TechArea = (typeof TECH_AREAS)[number];

const AREA_RULES: [TechArea, RegExp][] = [
  ["data", /\bdata\b|machine learning|\bml\b|\bai\b|analytics|analyst|scientist|research/i],
  ["support", /support|customer service|help ?desk|customer experience/i],
  ["engineering", /engineer|developer|devops|\bsre\b|architect|software|security|infrastructure|\bqa\b|programmer|technical lead|tech lead/i],
  ["product", /product|design|\bux\b|\bui\b|researcher/i],
  ["sales", /sales|account (executive|manager|director)|business development|partnership|customer success|marketing|growth|\bseo\b|content|brand|communications|\bpr\b|revenue/i],
  ["operations", /finance|account(ant|ing)|legal|counsel|operations|people|recruit|talent|\bhr\b|payroll|tax|compliance|procurement|executive assistant|office/i],
];
export const areaOf = (title: string): TechArea => AREA_RULES.find(([, re]) => re.test(title))?.[0] ?? "other";

export const TECH_REGIONS = ["WW", "EU", "NA", "LATAM", "APAC", "MEA"] as const;
export type TechRegion = (typeof TECH_REGIONS)[number];

const EU = new Set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB UK CH NO IS LI UA RS BA ME MK AL MD AD MC SM".split(" "));
const NA = new Set(["US", "CA"]);
const LATAM = new Set("MX BR AR CO CL PE UY PY BO EC VE CR PA GT HN SV NI DO PR CU".split(" "));
const APAC = new Set("AU NZ JP KR SG IN PH ID MY TH VN HK TW CN PK BD LK".split(" "));
const MEA = new Set("AE SA IL TR EG ZA NG KE MA TN GH QA KW BH OM JO".split(" "));

/** The region of one ISO-2 country, or null when the country is in none of the region lists. */
export function regionOfCountry(code: string): TechRegion | null {
  const c = code.toUpperCase();
  if (EU.has(c)) return "EU";
  if (NA.has(c)) return "NA";
  if (LATAM.has(c)) return "LATAM";
  if (APAC.has(c)) return "APAC";
  if (MEA.has(c)) return "MEA";
  return null;
}

/** ",WW," or e.g. ",EU,NA," (delimited so a LIKE '%,EU,%' filter is exact); "" when the posting names no country. */
export function regionsOf(countries: string[]): string {
  if (countries.includes("worldwide")) return ",WW,";
  const set = new Set<string>();
  for (const raw of countries) {
    const c = raw.toUpperCase();
    if (EU.has(c)) set.add("EU"); else if (NA.has(c)) set.add("NA"); else if (LATAM.has(c)) set.add("LATAM");
    else if (APAC.has(c)) set.add("APAC"); else if (MEA.has(c)) set.add("MEA");
  }
  return set.size ? `,${[...set].join(",")},` : "";
}
