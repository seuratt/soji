/**
 * APP-547 · Structured facts about a job, for the matching that uses the profile wizard answers (APP-546).
 *
 * One JSON column (`facts`) on `Job` (SOJI catalogue) and on `TechJob` (Tech & Startups). The same shape for both, so the
 * matching reads one type. Every field is optional knowledge: when a posting does not say something clearly, the field stays
 * empty / null / "UNKNOWN" — the rules below are conservative on purpose and never guess from vague wording.
 *
 * Order of trust: values set by the publisher (SOJI publish API) > the ATS's structured fields (Ashby/Lever/Greenhouse tags,
 * the workplace and countries the fetchers already read) > explicit phrases in the posting text (pt/en/es).
 */
import { countriesFromLocation } from "@/lib/cv/market/eligibility";
import { countryCode } from "@/lib/location";
import { WORKPLACES, type WorkplaceKind } from "./workplaces";

export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "HOURLY"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
// Client-safe module (no geo lists); re-exported so server code keeps importing from here.
export { WORKPLACES, type WorkplaceKind };
export const SALARY_PERIODS = ["HOUR", "DAY", "MONTH", "YEAR"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];
export type VisaSponsorship = "YES" | "NO" | "UNKNOWN";

/** Where a value came from: the publisher, the ATS fields, a phrase in the text, or a catalogue default. */
export type FactSource = "api" | "ats" | "text" | "db" | "default";

export type JobFacts = {
  v: 1;
  /** [] = the posting does not say. */
  employmentTypes: EmploymentType[];
  /** [] = the posting does not say. */
  workplace: WorkplaceKind[];
  /** Offices for hybrid / on-site roles. country = ISO alpha-2 or null when only a city is named. */
  locations: { city: string | null; country: string | null }[];
  /** Countries a remote role is open to (ISO alpha-2), ["worldwide"], or [] when unknown. */
  remoteRegions: string[];
  /** Whole units. period null when the posting gives an amount without saying per what. */
  salary: { min: number | null; max: number | null; period: SalaryPeriod | null; currency: string } | null;
  visaSponsorship: VisaSponsorship;
  /** Required overlap with a time zone, when the posting states one. */
  timezoneOverlap: { hours: number | null; zones: string[] } | null;
  sources: Partial<Record<"employmentTypes" | "workplace" | "locations" | "remoteRegions" | "salary" | "visaSponsorship" | "timezoneOverlap", FactSource>>;
  /** SOJI jobs: what the publisher set through the publish API, kept so a later re-extraction keeps it. */
  api?: FactOverrides;
};

export const EMPTY_FACTS: JobFacts = {
  v: 1,
  employmentTypes: [],
  workplace: [],
  locations: [],
  remoteRegions: [],
  salary: null,
  visaSponsorship: "UNKNOWN",
  timezoneOverlap: null,
  sources: {},
};

// ---------------------------------------------------------------------------------------------------------------
// Employment type
// ---------------------------------------------------------------------------------------------------------------

/** ATS tags are whole values ("FullTime", "Full-Time - Remote", "Contract"). Matched whole, so "Contract Management" or
 *  "Internal Audit" (department names) never count. */
const TAG_TYPES: [RegExp, EmploymentType][] = [
  [/^(full[\s-]?time|permanent)(\s+employee)?(\s*[:\-–]\s*remote)?$/i, "FULL_TIME"],
  [/^part[\s-]?time(\s+employee)?(\s*[:\-–]\s*remote)?$/i, "PART_TIME"],
  [/^(contract|contractor|temporary|fixed[\s-]term|freelance|freelancer)(\s*[:\-–]\s*remote)?$/i, "CONTRACT"],
];

export function typesFromTags(tags: readonly string[]): EmploymentType[] {
  const out = new Set<EmploymentType>();
  for (const raw of tags) {
    const t = String(raw).trim();
    for (const [re, type] of TAG_TYPES) if (re.test(t)) out.add(type);
  }
  return EMPLOYMENT_TYPES.filter((t) => out.has(t));
}

/** Phrases that state the contract type (pt/en/es). Word boundaries everywhere; negated mentions are ignored. */
const TEXT_TYPES: [RegExp, EmploymentType][] = [
  [/\b(full[\s-]time|tempo inteiro|tiempo completo|jornada completa|full[\s-]time position)\b/i, "FULL_TIME"],
  [/\b(part[\s-]time|tempo parcial|meio[\s-]tempo|medio tiempo|media jornada|tiempo parcial)\b/i, "PART_TIME"],
  [/\b(freelance|freelancer|independent contractor|contractor role|contract role|contract position|fixed[\s-]term contract|contrato de presta[cç][aã]o de servi[cç]os|trabalhador independente|aut[oó]nomo|contrato temporal|por proyecto)\b/i, "CONTRACT"],
  [/\b(paid (per|by the) hour|hourly (rate|pay|basis|contract)|per hour|pago [àa] hora|pagamento [àa] hora|por hora|pago por hora)\b/i, "HOURLY"],
];
const NEGATION = /\b(not|no|isn'?t|n[aã]o|sem|without|nem)\s+(a\s+|an\s+|uma?\s+)?$/i;

function mentions(text: string, re: RegExp): boolean {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  for (const m of text.matchAll(g)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 16), m.index);
    if (!NEGATION.test(before)) return true;
  }
  return false;
}

export function typesFromText(text: string): EmploymentType[] {
  const out = new Set<EmploymentType>();
  for (const [re, type] of TEXT_TYPES) if (mentions(text, re)) out.add(type);
  return EMPLOYMENT_TYPES.filter((t) => out.has(t));
}

// ---------------------------------------------------------------------------------------------------------------
// Workplace and locations
// ---------------------------------------------------------------------------------------------------------------

const HYBRID_RE = /\b(hybrid|h[ií]brido|h[ií]brida)\b/i;
const ONSITE_RE = /\b(on[\s-]?site|in[\s-]office|office[\s-]based|presencial|no escrit[oó]rio|en la oficina)\b/i;

export function workplaceFromText(text: string): WorkplaceKind[] {
  const out: WorkplaceKind[] = [];
  if (mentions(text, HYBRID_RE)) out.push("HYBRID");
  if (mentions(text, ONSITE_RE)) out.push("ONSITE");
  return out;
}

/** Intl's reverse lookup returns a few non-country codes for real names ("France" → FX, Metropolitan France). */
const NOT_COUNTRIES: Record<string, string> = { FX: "FR" };
function isoCountry(name: string): string | undefined {
  const code = countryCode(name) ?? (/^[A-Z]{2}$/.test(name.trim()) ? name.trim() : undefined);
  return code ? NOT_COUNTRIES[code] ?? code : undefined;
}

/** "Lisbon, Portugal" → [{ city: "Lisbon", country: "PT" }]; "Porto" → [{ city: "Porto", country: null }]; "Remote" → []. */
export function locationsFromText(location: string): JobFacts["locations"] {
  const raw = (location ?? "").trim();
  if (!raw || /\b(remote|remoto|anywhere|worldwide|global)\b/i.test(raw)) return [];
  const out: JobFacts["locations"] = [];
  for (const part of raw.split(/\s*[;|/]\s*/)) {
    const bits = part.split(",").map((b) => b.trim()).filter(Boolean);
    if (!bits.length) continue;
    const last = bits[bits.length - 1];
    const country = isoCountry(last);
    const city = country ? (bits.length > 1 ? bits[0] : null) : bits[0];
    if (city || country) out.push({ city: city ? city.slice(0, 80) : null, country: country ?? null });
  }
  return out.slice(0, 10);
}

// ---------------------------------------------------------------------------------------------------------------
// Salary
// ---------------------------------------------------------------------------------------------------------------

const CURRENCY_SIGNS: Record<string, string> = { "$": "USD", "US$": "USD", "€": "EUR", "£": "GBP", "R$": "BRL", "C$": "CAD", "A$": "AUD", "CHF": "CHF" };
const CODES = "USD|EUR|GBP|BRL|CAD|AUD|CHF|PLN|SEK|NOK|DKK|INR|MXN|JPY|SGD|NZD|CZK|RON|HUF|ZAR";

const PERIOD_WORDS: [RegExp, SalaryPeriod][] = [
  [/(\/\s*(hr|hour|h)\b|per hour|an hour|hourly|por hora|[àa] hora|\/hora)/i, "HOUR"],
  [/(\/\s*day\b|per day|a day|daily rate|por dia|por d[ií]a|\/dia)/i, "DAY"],
  [/(\/\s*(mo|month)\b|per month|a month|monthly|por m[eê]s|mensal|mensual|\/m[eê]s)/i, "MONTH"],
  [/(\/\s*(yr|year)\b|per year|a year|per annum|annual|annually|yearly|por ano|anual|por a[nñ]o|\/ano)/i, "YEAR"],
];

function amount(raw: string): number | null {
  let s = raw.trim().toLowerCase();
  const k = /k$/.test(s);
  s = s.replace(/k$/, "");
  // "120,000" / "120.000" / "120 000" → 120000; "12.5" stays decimal.
  if (/^\d{1,3}([.,\s]\d{3})+$/.test(s)) s = s.replace(/[.,\s]/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(k ? n * 1000 : n);
}

const NUM = String.raw`\d{1,3}(?:[.,\s]\d{3})+|\d+(?:[.,]\d+)?k?`;
const SIGN = String.raw`US\$|R\$|C\$|A\$|\$|€|£`;
/** "$120,000 - $150,000", "€50k–€70k", "USD 60-80/hour", "60 000 – 80 000 EUR". */
const SALARY_RE = new RegExp(
  String.raw`(?:(${SIGN})\s?|\b(${CODES})\s?)(${NUM})(?:\s*(?:-|–|—|to|a|até|hasta)\s*(?:${SIGN}|\b(?:${CODES})\s?)?\s?(${NUM}))?(?:\s?(${CODES})\b)?|(${NUM})\s*(?:-|–|—|to|a|até|hasta)\s*(${NUM})\s?(${SIGN}|${CODES})\b`,
  "i",
);
const SALARY_CONTEXT = /\b(salary|salaries|compensation|pay range|base pay|base salary|pay rate|hourly rate|rate:|remunera[cç][aã]o|sal[aá]rio|vencimento|retribui[cç][aã]o|salario|remuneraci[oó]n|sueldo)\b/i;

/** From a structured salary text (fetchers) or a salary line in the posting. Needs a currency; period only when stated. */
export function parseSalary(text: string | null | undefined): JobFacts["salary"] {
  const s = (text ?? "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  const m = SALARY_RE.exec(s);
  if (!m) return null;
  let cur: string | undefined;
  let lo: number | null;
  let hi: number | null;
  if (m[3]) {
    cur = m[1] ? CURRENCY_SIGNS[m[1].toUpperCase()] ?? CURRENCY_SIGNS[m[1]] : m[2]?.toUpperCase();
    if (m[5]) cur = m[5].toUpperCase();
    lo = amount(m[3]);
    hi = m[4] ? amount(m[4]) : null;
  } else {
    const c = m[8];
    cur = CURRENCY_SIGNS[c] ?? c?.toUpperCase();
    lo = amount(m[6]);
    hi = amount(m[7]);
  }
  if (!cur || lo == null) return null;
  if (hi != null && hi < lo) [lo, hi] = [hi, lo];
  const tail = s.slice(m.index, m.index + m[0].length + 24);
  const period = PERIOD_WORDS.find(([re]) => re.test(tail))?.[1] ?? null;
  return { min: lo, max: hi ?? lo, period, currency: cur };
}

/** A salary stated in the posting body: only on a line that talks about pay. */
export function salaryFromDescription(description: string): JobFacts["salary"] {
  for (const line of (description ?? "").split(/\n+/)) {
    if (line.length > 400 || !SALARY_CONTEXT.test(line)) continue;
    const s = parseSalary(line);
    // "The range of annual base salary is $X — $Y": the period word may come before the amounts.
    if (s && !s.period) s.period = PERIOD_WORDS.find(([re]) => re.test(line))?.[1] ?? null;
    if (s) return s;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Visa sponsorship and time zone
// ---------------------------------------------------------------------------------------------------------------

const VISA_NO = [
  /\b(no|not)\s+(able\s+to\s+)?(offer|provide|support)\s+(visa\s+)?sponsorship\b/i,
  /\bno\s+visa\s+sponsorship\b/i,
  /\b(unable|not able|aren'?t able|are not able|cannot|can'?t|can\s?not|will not|won'?t|do not|don'?t|does not)\s+(to\s+)?(successfully\s+)?(offer\s+|provide\s+)?sponsor(ship)?\b/i,
  /\bsponsorship\s+(is\s+)?(not\s+available|unavailable|not\s+offered|not\s+provided)\b/i,
  /\bwithout\s+(the\s+need\s+for\s+|requiring\s+)?(visa|employer|employment|immigration)\s+sponsorship\b/i,
  /\b(authori[sz]ed|eligible|legally\s+able|right)\s+to\s+work\b[^.\n]{0,80}\bwithout\s+(\w+\s+){0,3}sponsorship\b/i,
  /\b(sem|n[aã]o\s+(oferecemos|damos|temos))\s+(patroc[ií]nio|apoio)\s+(de|ao|com o)\s+visto\b/i,
  /\bn[aã]o\s+patrocinamos\s+vistos?\b/i,
  /\b(sin|no\s+ofrecemos)\s+patrocinio\s+(de\s+)?(visa|visado)\b/i,
];
const VISA_YES = [
  /(?<!\bno\s)(?<!\bnot\s)\bvisa\s+sponsorship\s+(is\s+)?(available|provided|offered|possible)\b/i,
  /\b(we|company)\s+(can|will|do|does)\s+sponsor\s+(work\s+)?visas?\b/i,
  /\b(offer|provide|including|includes)\s+(full\s+)?visa\s+sponsorship\b/i,
  /\b(relocation|reloca[cç][aã]o)\s+(and|e|y)\s+(visa|visto)\s+(support|apoio|assistance)\b/i,
  /\bvisa\s+(support|assistance)\s+(is\s+)?(available|provided|offered)\b/i,
  /\b(oferecemos|damos|com)\s+(patroc[ií]nio|apoio)\s+(de|ao|no|com o)\s+visto\b/i,
  /\b(ofrecemos|con)\s+(patrocinio|apoyo)\s+(de|con|para)\s+(la\s+)?visa\b/i,
];

/** YES / NO only when the posting says so; both, or neither → UNKNOWN. */
export function visaFromText(text: string): VisaSponsorship {
  const no = VISA_NO.some((re) => re.test(text));
  const yes = VISA_YES.some((re) => re.test(text));
  if (no && !yes) return "NO";
  if (yes && !no) return "YES";
  return "UNKNOWN";
}

const TZ_TOKEN = String.raw`(?:CET|CEST|EET|WET|GMT|UTC|BST|EST|EDT|CST|CDT|MST|PST|PDT|ET|PT|IST|AEST|BRT)(?:\s?[+-]\s?\d{1,2})?`;
const TZ_HOURS = /\b(\d{1,2})\s*(?:\+\s*)?hours?\s+(?:of\s+)?overlap\b|\boverlap\s+(?:of\s+)?(?:at least\s+)?(\d{1,2})\s*hours?\b|\b(\d{1,2})\s*horas?\s+de\s+sobreposi[cç][aã]o\b|\b(\d{1,2})\s*horas?\s+de\s+solapamiento\b/i;
/** Time-zone abbreviations are matched case-sensitively and whole ("estimation" is not EST). */
const TZ_ZONES = new RegExp(
  String.raw`\b(?:[Oo]verlap|[Ww]orking [Hh]ours|[Tt]ime ?[Zz]ones?|[Bb]usiness [Hh]ours|[Ff]uso [Hh]or[aá]rio|[Hh]or[aá]rio|[Zz]ona [Hh]oraria)\b[^.\n]{0,60}?\b(${TZ_TOKEN})\b`,
  "g",
);

export function timezoneFromText(text: string): JobFacts["timezoneOverlap"] {
  const h = TZ_HOURS.exec(text);
  const hours = h ? Number(h[1] ?? h[2] ?? h[3] ?? h[4]) : null;
  const zones = new Set<string>();
  for (const m of text.matchAll(TZ_ZONES)) zones.add(m[1].replace(/\s+/g, "").toUpperCase());
  if (hours == null && zones.size === 0) return null;
  return { hours: hours != null && hours > 0 && hours <= 12 ? hours : null, zones: [...zones].slice(0, 6) };
}

// ---------------------------------------------------------------------------------------------------------------
// Whole job
// ---------------------------------------------------------------------------------------------------------------

/** Publisher-set values (SOJI publish API). Each, when present, wins over anything read from the text. */
export type FactOverrides = Partial<{
  employmentTypes: EmploymentType[];
  workplace: WorkplaceKind[];
  visaSponsorship: VisaSponsorship;
  salaryPeriod: SalaryPeriod;
  timezoneOverlap: { hours: number | null; zones: string[] };
  remoteRegions: string[];
}>;

export type SojiJobInput = {
  location: string;
  remote: boolean;
  contractType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "FREELANCE";
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  description: string;
  overrides?: FactOverrides | null;
};

/**
 * SOJI catalogue job. The catalogue is hourly remote project work (AI training, rating, data work), so a job published with
 * the API default contractType (CONTRACT) is HOURLY unless the publisher says otherwise; FULL_TIME / PART_TIME map across.
 * Salary: the publish API stores hourly rates (APP-515); a stored range below 1 000 is per hour, otherwise the period is left
 * unknown rather than guessed.
 */
export function factsForSojiJob(job: SojiJobInput): JobFacts {
  const o = job.overrides ?? {};
  const f: JobFacts = { ...EMPTY_FACTS, sources: {}, ...(Object.keys(o).length ? { api: o } : {}) };
  if (o.employmentTypes?.length) [f.employmentTypes, f.sources.employmentTypes] = [o.employmentTypes, "api"];
  else if (job.contractType === "FULL_TIME" || job.contractType === "PART_TIME") [f.employmentTypes, f.sources.employmentTypes] = [[job.contractType], "db"];
  else [f.employmentTypes, f.sources.employmentTypes] = [["HOURLY"], "default"];

  if (o.workplace?.length) [f.workplace, f.sources.workplace] = [o.workplace, "api"];
  else if (job.remote) [f.workplace, f.sources.workplace] = [["REMOTE"], "db"];
  else {
    const w = workplaceFromText(`${job.location}\n${job.description}`);
    [f.workplace, f.sources.workplace] = w.length ? [w, "text"] : [["ONSITE"], "db"];
  }
  if (f.workplace.some((w) => w !== "REMOTE")) {
    f.locations = locationsFromText(job.location);
    if (f.locations.length) f.sources.locations = "db";
  }
  if (o.remoteRegions?.length) [f.remoteRegions, f.sources.remoteRegions] = [o.remoteRegions, "api"];
  else if (f.workplace.includes("REMOTE")) {
    const c = countriesFromLocation(job.location);
    f.remoteRegions = c === "worldwide" ? ["worldwide"] : c;
    if (f.remoteRegions.length) f.sources.remoteRegions = "db";
  }
  const lo = job.salaryMin ?? job.salaryMax;
  const hi = job.salaryMax ?? job.salaryMin;
  if (lo != null && hi != null && lo > 0) {
    const top = Math.max(lo, hi);
    const period = o.salaryPeriod ?? (top < 1000 ? "HOUR" : null);
    f.salary = { min: Math.min(lo, hi), max: top, period, currency: (job.salaryCurrency || "USD").toUpperCase() };
    f.sources.salary = o.salaryPeriod ? "api" : "db";
  } else {
    const s = salaryFromDescription(job.description);
    if (s) [f.salary, f.sources.salary] = [s, "text"];
  }
  if (o.visaSponsorship && o.visaSponsorship !== "UNKNOWN") [f.visaSponsorship, f.sources.visaSponsorship] = [o.visaSponsorship, "api"];
  else {
    f.visaSponsorship = visaFromText(job.description);
    if (f.visaSponsorship !== "UNKNOWN") f.sources.visaSponsorship = "text";
  }
  if (o.timezoneOverlap) [f.timezoneOverlap, f.sources.timezoneOverlap] = [o.timezoneOverlap, "api"];
  else {
    f.timezoneOverlap = timezoneFromText(job.description);
    if (f.timezoneOverlap) f.sources.timezoneOverlap = "text";
  }
  return f;
}

export type TechJobInput = {
  title: string;
  location: string;
  /** ISO codes, ["worldwide"], or []. */
  countries: string[];
  tags: string[];
  salary: string | null;
  description: string;
  /** The Tech crawl keeps fully remote roles only (crawl.ts), so this is REMOTE unless a caller says otherwise. */
  workplace?: WorkplaceKind[];
};

/** Tech & Startups role: ATS tags and fields first, then explicit phrases in the posting. */
export function factsForTechJob(job: TechJobInput): JobFacts {
  const f: JobFacts = { ...EMPTY_FACTS, sources: {} };
  const tagTypes = typesFromTags(job.tags);
  if (tagTypes.length) [f.employmentTypes, f.sources.employmentTypes] = [tagTypes, "ats"];
  else {
    const t = typesFromText(`${job.title}\n${job.description}`);
    if (t.length) [f.employmentTypes, f.sources.employmentTypes] = [t, "text"];
  }
  f.workplace = job.workplace?.length ? job.workplace : ["REMOTE"];
  f.sources.workplace = "ats";
  if (f.workplace.some((w) => w !== "REMOTE")) {
    f.locations = locationsFromText(job.location);
    if (f.locations.length) f.sources.locations = "ats";
  }
  if (job.countries.length) [f.remoteRegions, f.sources.remoteRegions] = [job.countries.slice(0, 80), "ats"];
  const s = parseSalary(job.salary);
  if (s) [f.salary, f.sources.salary] = [s, "ats"];
  else {
    const d = salaryFromDescription(job.description);
    if (d) [f.salary, f.sources.salary] = [d, "text"];
  }
  f.visaSponsorship = visaFromText(job.description);
  if (f.visaSponsorship !== "UNKNOWN") f.sources.visaSponsorship = "text";
  f.timezoneOverlap = timezoneFromText(job.description);
  if (f.timezoneOverlap) f.sources.timezoneOverlap = "text";
  return f;
}

/** Read a stored `facts` column defensively (old rows, hand edits): anything malformed becomes the empty facts. */
export function readFacts(raw: unknown): JobFacts {
  if (!raw || typeof raw !== "object") return EMPTY_FACTS;
  const r = raw as Partial<JobFacts>;
  const list = <T extends string>(x: unknown, allowed: readonly T[]): T[] => (Array.isArray(x) ? x.filter((v): v is T => allowed.includes(v as T)) : []);
  return {
    v: 1,
    employmentTypes: list(r.employmentTypes, EMPLOYMENT_TYPES),
    workplace: list(r.workplace, WORKPLACES),
    // Rows stored before the FX fix (APP-547) still say FX for France: read them as FR (APP-546 B QA of the eligibility).
    locations: Array.isArray(r.locations)
      ? r.locations.filter((l) => l && typeof l === "object").slice(0, 10).map((l) => (l.country && NOT_COUNTRIES[l.country] ? { ...l, country: NOT_COUNTRIES[l.country] } : l))
      : [],
    remoteRegions: Array.isArray(r.remoteRegions) ? [...new Set(r.remoteRegions.filter((x): x is string => typeof x === "string").map((x) => NOT_COUNTRIES[x] ?? x))] : [],
    salary: r.salary && typeof r.salary === "object" && typeof r.salary.currency === "string" ? r.salary : null,
    visaSponsorship: r.visaSponsorship === "YES" || r.visaSponsorship === "NO" ? r.visaSponsorship : "UNKNOWN",
    timezoneOverlap: r.timezoneOverlap && typeof r.timezoneOverlap === "object" ? r.timezoneOverlap : null,
    sources: r.sources && typeof r.sources === "object" ? r.sources : {},
    ...(r.api && typeof r.api === "object" ? { api: r.api } : {}),
  };
}

/** Zod-free validation of publisher overrides is done by the API schema; this merges a partial update over stored ones. */
export function mergeOverrides(stored: FactOverrides | undefined, next: FactOverrides | undefined): FactOverrides | undefined {
  const out = { ...(stored ?? {}), ...(next ?? {}) } as FactOverrides;
  for (const k of Object.keys(out) as (keyof FactOverrides)[]) if (out[k] === undefined || out[k] === null) delete out[k];
  return Object.keys(out).length ? out : undefined;
}
