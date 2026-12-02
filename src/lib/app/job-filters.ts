/**
 * APP-553 · Filters of Vagas › Todas (and the other views): country and city, work mode and kind of work, area (APP-551
 * concepts), sector and level, salary ("only with salary" and a minimum) and visa (visa-status.ts).
 *
 * - Each row carries its facets (`JobFacets`, computed on the server by `jobFacets`), so SOJI and Tech & Startups rows are
 *   filtered in the browser; Worldwide rows beyond the loaded ones are read in the database with the same filters
 *   (world-feed.ts `worldFilterWhere`, keyset pages).
 * - Within a group the options are alternatives (OR); groups combine (AND). The count of an option is the number of rows
 *   with every OTHER group applied plus that option (`facetCounts`), like the "Origem" counts.
 * - The state lives in the URL (`writeJobFilters`): shareable, and "back" undoes a change. Unknown values are dropped.
 *
 * Pure functions, shared by the server, the screen and the tests.
 */
import { CONCEPTS, fold, titleIn, type ConceptId } from "./area-concepts";
import { SECTORS, WORK_TYPES, type Sector, type WorkType } from "./profile-wizard";
import { sectorHit } from "./job-work-types";
import { VISA_STATES, VISA_SUPPORT, type AdVisa, type VisaState } from "./visa-status";

/** Visa filter values: the person's 4 states, and "support" (ad or register says the company sponsors), for everyone. */
export const VISA_OPTIONS = [...VISA_STATES, VISA_SUPPORT] as const;
export type VisaOption = (typeof VISA_OPTIONS)[number];

export const JOB_MODES = ["remote", "hybrid", "onsite"] as const;
export type JobMode = (typeof JOB_MODES)[number];
export const JOB_LEVELS = ["intern", "junior", "senior", "lead", "director", "none"] as const;
export type JobLevel = Exclude<(typeof JOB_LEVELS)[number], "none">;
export type LevelOption = (typeof JOB_LEVELS)[number];
/** Areas offered in the filter: every APP-551 concept except leadership (a modifier, not a function). */
export const FILTER_AREAS = CONCEPTS.map((c) => c.id).filter((id): id is Exclude<ConceptId, "leadership"> => id !== "leadership");
export type FilterArea = (typeof FILTER_AREAS)[number];
export const PAY_MINIMUMS = { year: [20000, 30000, 40000, 50000, 75000, 100000, 150000], hour: [10, 15, 20, 30, 40, 60] } as const;
export type PayPer = keyof typeof PAY_MINIMUMS;
/** "Remoto, todo o mundo" in the country list: remote roles open to anyone. */
export const WORLDWIDE = "WW";

export type JobFacets = {
  /** Offices of a hybrid / on-site role, or the countries a remote role is restricted to (ISO alpha-2). */
  countries: string[];
  /** A remote role open to anyone anywhere. */
  worldwide: boolean;
  /** The first office's city, as the posting writes it (null when none). */
  city: string | null;
  modes: JobMode[];
  kinds: WorkType[];
  areas: FilterArea[];
  sectors: Sector[];
  level: JobLevel | null;
  /** Stated pay, top of the range, in the posting's currency, per year and / or per hour (null when the period is not one). */
  pay: { cur: string; year: number | null; hour: number | null } | null;
  /** What the ad says about visa sponsorship. */
  ad: AdVisa;
  /** Every country of the role's offices (Worldwide keeps one in `countries` for the filters; the panel and tag need all). */
  allCountries?: string[];
  /** An official register of one of the job's countries lists the company (Worldwide: WorldJob.appReg). */
  reg?: boolean;
  /** "Com apoio de visto": the ad says it sponsors, or it says nothing and a register of the job's country lists the company. */
  support?: boolean;
};

export type JobFilters = {
  countries: string[];
  city: string | null;
  modes: JobMode[];
  kinds: WorkType[];
  areas: FilterArea[];
  sectors: Sector[];
  levels: LevelOption[];
  /** Only roles that state a salary. */
  pay: boolean;
  /** Minimum (top of the range ≥ min) in `cur`, per `per`. Applies only to roles in that currency (no conversion). */
  min: number | null;
  cur: string;
  per: PayPer;
  visa: VisaOption[];
};

export const EMPTY_FILTERS: JobFilters = { countries: [], city: null, modes: [], kinds: [], areas: [], sectors: [], levels: [], pay: false, min: null, cur: "EUR", per: "year", visa: [] };

export type FilterGroup = "country" | "city" | "mode" | "kind" | "area" | "sector" | "level" | "pay" | "visa";
export const FILTER_GROUPS: readonly FilterGroup[] = ["country", "city", "mode", "kind", "area", "sector", "level", "pay", "visa"];

// ---------------------------------------------------------------------------------------------------------------
// Facets of a job
// ---------------------------------------------------------------------------------------------------------------

/**
 * Level from explicit words in the title (never guessed): director (head of, director, VP, chief … officer) > lead (lead,
 * principal, staff) > senior > intern (intern, trainee, estágio, working student, apprentice) > junior (junior, entry level,
 * early career, graduate). Anything else → null ("Não indicado" in the filter).
 */
const LEVEL_RX: [JobLevel, RegExp][] = [
  // QA M8: "Director of Photography" is a craft, not a level; "CTO Office Analyst" is not the CTO.
  ["director", /^\s*(head of|director\b(?! of photography)|diretora?\b|directora?\b)|\b(vp|svp|evp|vice president|chief [a-z]+ officer|managing director)\b|^\s*(cto|ceo|cpo|cfo|coo)\s*(,|$|-|\()/i],
  ["lead", /\b(lead|principal|staff (software |data |machine learning |ml |product |ux |ui |research |platform |security |backend |frontend )?(engineer|scientist|designer|architect|developer|researcher))\b|\b(team|tech|technical|engineering|design|product) lead\b/i],
  ["senior", /\b(senior|s[eé]nior|snr)\b|\bsr\.?(?=\s)/i],
  ["intern", /\b(interns?|internship|trainee|est[aá]gi[oá]ri[oa]|est[aá]gio|becari[oa]|pr[aá]cticas|working student|werkstudent|apprentice(ship)?)\b/i],
  ["junior", /\b(junior|j[uú]nior|jr\.?(?=\s|$)|entry[- ]level|early[- ]career|new grad(uate)?|graduate (program(me)?|scheme|engineer|analyst|developer|role))\b/i],
];
export function jobLevel(title: string): JobLevel | null {
  // "Lead Generation", "Senior Living" are not levels.
  const t = title.replace(/\blead generation\b/gi, "").replace(/\bsenior (living|care|citizens?|home)\b/gi, "");
  for (const [lv, re] of LEVEL_RX) if (re.test(t)) return lv;
  return null;
}

/** APP-551 concepts whose titles hold this title (the same rule as the matching's title guards). */
const GRAPHIC_WORDS = /\b(graphic|brand|motion|illustrat\w*|video|art director|creative|grafic\w*)\b/;
export function jobAreas(title: string): FilterArea[] {
  const t = fold(title);
  // graphic_design's title rule accepts any "designer" (it was built to open roles, not to label them): as a filter
  // label it needs a graphic word, so a Product Designer is not filed under graphic design.
  return FILTER_AREAS.filter((id) => titleIn(id, t) && (id !== "graphic_design" || GRAPHIC_WORDS.test(t)));
}

export const jobSectors = (title: string, company: string): Sector[] => SECTORS.filter((s) => sectorHit({ title, company }, [s]));

/** Per year from a stated period ("year", "month" ×12, "week" ×52, "day" ×260); per hour only from "hour". Top of the range; nonsense values dropped. */
export function payOf(s: { min: number | null; max: number | null; period: string | null; currency: string | null } | null | undefined): JobFacets["pay"] {
  if (!s || !s.currency) return null;
  const top = Math.max(s.min ?? 0, s.max ?? 0);
  if (!(top > 0)) return null;
  const p = (s.period ?? "").toLowerCase();
  // QA M12: week and day too (52 weeks, 260 working days), the same factors as the database filter (world-feed.ts).
  const year = p === "year" ? top : p === "month" ? top * 12 : p === "week" ? top * 52 : p === "day" ? top * 260 : null;
  const hour = p === "hour" ? top : null;
  return {
    cur: s.currency.toUpperCase(),
    year: year != null && year >= 1000 && year <= 5_000_000 ? Math.round(year) : null,
    hour: hour != null && hour >= 1 && hour <= 1000 ? hour : null,
  };
}

export type FacetInput = {
  title: string;
  company: string;
  /** Office countries (hybrid / on-site) or remote countries; "worldwide" marks a worldwide remote role. */
  countries: string[];
  city?: string | null;
  modes: JobMode[];
  kinds: WorkType[] | null;
  salary?: Parameters<typeof payOf>[0];
  ad: AdVisa;
};

export function jobFacets(j: FacetInput): JobFacets {
  const worldwide = j.countries.some((c) => c.toLowerCase() === "worldwide");
  return {
    countries: [...new Set(j.countries.map((c) => c.toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c)))].slice(0, 250),
    worldwide,
    city: j.city?.trim() ? j.city.trim().slice(0, 80) : null,
    modes: j.modes,
    kinds: j.kinds ?? [],
    areas: jobAreas(j.title),
    sectors: jobSectors(j.title, j.company),
    level: jobLevel(j.title),
    pay: payOf(j.salary),
    ad: j.ad,
    support: j.ad === "yes",
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Matching and counts
// ---------------------------------------------------------------------------------------------------------------

export type FilterRow = { facets?: JobFacets | null; visa?: { state: VisaState } | null; /** How many roles this row stands for (a snapshot cell); 1 by default. */ n?: number };

const anyIn = <T,>(have: readonly T[], want: readonly T[]) => !want.length || have.some((x) => want.includes(x));

export function matchesGroup(r: FilterRow, f: JobFilters, g: FilterGroup): boolean {
  const x = r.facets;
  switch (g) {
    case "country":
      if (!f.countries.length) return true;
      if (!x) return false;
      return (f.countries.includes(WORLDWIDE) && x.worldwide) || x.countries.some((c) => f.countries.includes(c));
    case "city":
      return !f.city || (!!x?.city && fold(x.city) === fold(f.city));
    case "mode":
      return !f.modes.length || (!!x && anyIn(x.modes, f.modes));
    case "kind":
      return !f.kinds.length || (!!x && anyIn(x.kinds, f.kinds));
    case "area":
      return !f.areas.length || (!!x && anyIn(x.areas, f.areas));
    case "sector":
      return !f.sectors.length || (!!x && anyIn(x.sectors, f.sectors));
    case "level":
      return !f.levels.length || (!!x && f.levels.includes(x.level ?? "none"));
    case "pay": {
      if (!f.pay && f.min == null) return true;
      if (!x?.pay) return false;
      if (f.min == null) return true;
      const v = f.per === "hour" ? x.pay.hour : x.pay.year;
      return x.pay.cur === f.cur && v != null && v >= f.min;
    }
    case "visa":
      return !f.visa.length || (!!r.visa && f.visa.includes(r.visa.state)) || (f.visa.includes(VISA_SUPPORT) && !!x?.support);
  }
}

export function matchesFilters(r: FilterRow, f: JobFilters, skip?: FilterGroup): boolean {
  for (const g of FILTER_GROUPS) if (g !== skip && !matchesGroup(r, f, g)) return false;
  return true;
}

export type FacetCounts = {
  country: Record<string, number>;
  /** Roles that sponsor (ad or register) per country, with the other filters applied. */
  countrySponsors: Record<string, number>;
  city: Record<string, number>;
  mode: Record<JobMode, number>;
  kind: Record<WorkType, number>;
  area: Record<string, number>;
  sector: Record<string, number>;
  level: Record<LevelOption, number>;
  pay: { any: number; min: Record<string, number>; currencies: Record<string, number> };
  visa: Record<VisaOption, number>;
  /** Rows that pass every filter. */
  total: number;
};

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

/**
 * Counts per option, each with every other group applied (selecting it would show that many rows, all else equal).
 * The city counts are within the chosen countries (the city list only appears once a country is chosen).
 */
export function facetCounts(rows: FilterRow[], f: JobFilters): FacetCounts {
  const out: FacetCounts = {
    country: {},
    countrySponsors: {},
    city: {},
    mode: zero(JOB_MODES),
    kind: zero(WORK_TYPES),
    area: zero(FILTER_AREAS),
    sector: zero(SECTORS),
    level: zero(JOB_LEVELS),
    pay: { any: 0, min: {}, currencies: {} },
    visa: zero(VISA_OPTIONS),
    total: 0,
  };
  const mins = PAY_MINIMUMS[f.per];
  for (const r of rows) {
    const x = r.facets;
    if (!x) continue;
    const w = r.n ?? 1;
    // One pass per row: the groups it fails decide which counts it may still join (only when it fails at most one).
    const failed: FilterGroup[] = [];
    for (const g of FILTER_GROUPS) if (!matchesGroup(r, f, g)) failed.push(g);
    if (!failed.length) out.total += w;
    if (failed.length > 2) continue;
    // The city belongs to the countries: country counts ignore the chosen city too.
    const only = (g: FilterGroup) => failed.every((x) => x === g || (g === "country" && x === "city"));
    if (only("country")) {
      const sponsors = r.visa?.state === "sponsors" || (!r.visa && x.ad === "yes");
      for (const c of x.countries) {
        out.country[c] = (out.country[c] ?? 0) + w;
        if (sponsors) out.countrySponsors[c] = (out.countrySponsors[c] ?? 0) + w;
      }
      if (x.worldwide) out.country[WORLDWIDE] = (out.country[WORLDWIDE] ?? 0) + w;
    }
    if (only("city") && x.city) out.city[x.city] = (out.city[x.city] ?? 0) + w;
    if (only("mode")) for (const m of x.modes) out.mode[m] += w;
    if (only("kind")) for (const k of x.kinds) out.kind[k] += w;
    if (only("area")) for (const a of x.areas) out.area[a] += w;
    if (only("sector")) for (const s of x.sectors) out.sector[s] += w;
    if (only("level")) out.level[x.level ?? "none"] += w;
    if (only("pay") && x.pay) {
      out.pay.any += w;
      const v = f.per === "hour" ? x.pay.hour : x.pay.year;
      if (v != null) out.pay.currencies[x.pay.cur] = (out.pay.currencies[x.pay.cur] ?? 0) + w;
      if (x.pay.cur === f.cur && v != null) for (const m of mins) if (v >= m) out.pay.min[String(m)] = (out.pay.min[String(m)] ?? 0) + w;
    }
    if (only("visa")) {
      if (r.visa) out.visa[r.visa.state] += w;
      if (x.support) out.visa[VISA_SUPPORT] += w;
    }
  }
  return out;
}

/** Sum of two count sets (browser rows + the Worldwide snapshot). */
export function addCounts(a: FacetCounts, b: FacetCounts | null | undefined): FacetCounts {
  if (!b) return a;
  const add = (x: Record<string, number>, y: Record<string, number>) => {
    const o: Record<string, number> = { ...x };
    for (const [k, v] of Object.entries(y)) o[k] = (o[k] ?? 0) + v;
    return o;
  };
  return {
    country: add(a.country, b.country),
    countrySponsors: add(a.countrySponsors, b.countrySponsors),
    city: add(a.city, b.city),
    mode: add(a.mode, b.mode) as FacetCounts["mode"],
    kind: add(a.kind, b.kind) as FacetCounts["kind"],
    area: add(a.area, b.area),
    sector: add(a.sector, b.sector),
    level: add(a.level, b.level) as FacetCounts["level"],
    pay: { any: a.pay.any + b.pay.any, min: add(a.pay.min, b.pay.min), currencies: add(a.pay.currencies, b.pay.currencies) },
    visa: add(a.visa, b.visa) as FacetCounts["visa"],
    total: a.total + b.total,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// URL
// ---------------------------------------------------------------------------------------------------------------

type ParamsLike = { get(name: string): string | null };
const REGION_EN = new Intl.DisplayNames(["en"], { type: "region" });
/** QA M9: a real ISO country (Intl knows its name), not any two letters ("XX"). */
export function isRegion(code: string): boolean {
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "ZZ" || code === "EU" || code === "UN") return false;
  try {
    const n = REGION_EN.of(code);
    return !!n && n !== code;
  } catch {
    return false;
  }
}
const list = (p: ParamsLike, key: string) => (p.get(key) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const pick = <T extends string>(vals: string[], allowed: readonly T[]) => [...new Set(vals.filter((v): v is T => (allowed as readonly string[]).includes(v)))];
const CUR = /^[A-Z]{3}$/;

export function parseJobFilters(p: ParamsLike): JobFilters {
  const per: PayPer = p.get("per") === "hour" ? "hour" : "year";
  const minRaw = Number(p.get("min"));
  const min = (PAY_MINIMUMS[per] as readonly number[]).includes(minRaw) ? minRaw : null;
  const cur = (p.get("cur") ?? "").toUpperCase();
  const countries = [...new Set(list(p, "country").map((c) => c.toUpperCase()).filter((c) => c === WORLDWIDE || isRegion(c)))].slice(0, 10);
  const city = (p.get("city") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  return {
    countries,
    // A city only means something inside one chosen country.
    city: city && countries.length ? city : null,
    modes: pick(list(p, "mode"), JOB_MODES),
    kinds: pick(list(p, "kind"), WORK_TYPES),
    areas: pick(list(p, "area"), FILTER_AREAS),
    sectors: pick(list(p, "sector"), SECTORS),
    levels: pick(list(p, "level"), JOB_LEVELS),
    pay: p.get("pay") === "1" || min != null,
    min,
    cur: CUR.test(cur) ? cur : EMPTY_FILTERS.cur,
    per,
    visa: pick(list(p, "visa"), VISA_OPTIONS),
  };
}

const FILTER_KEYS = ["country", "city", "mode", "kind", "area", "sector", "level", "pay", "min", "cur", "per", "visa"];

/** Writes the filters into `base` (other parameters kept); defaults are removed. Returns the search without "?". */
export function writeJobFilters(base: string | URLSearchParams, f: JobFilters): string {
  const p = new URLSearchParams(base);
  for (const k of FILTER_KEYS) p.delete(k);
  const set = (k: string, v: readonly string[]) => v.length && p.set(k, v.join(","));
  set("country", f.countries);
  if (f.city && f.countries.length) p.set("city", f.city);
  set("mode", f.modes);
  set("kind", f.kinds);
  set("area", f.areas);
  set("sector", f.sectors);
  set("level", f.levels);
  if (f.min != null) {
    p.set("min", String(f.min));
    p.set("cur", f.cur);
    if (f.per !== "year") p.set("per", f.per);
  } else if (f.pay) p.set("pay", "1");
  set("visa", f.visa);
  return p.toString().replace(/%2C/gi, ",");
}

/** How many filters are on ("Filtros · N" = the number of chips). */
export function jobFiltersCount(f: JobFilters): number {
  // QA M9: one per chosen value (the number of chips), not per group.
  return f.countries.length + (f.city ? 1 : 0) + f.modes.length + f.kinds.length + f.areas.length + f.sectors.length + f.levels.length + (f.pay || f.min != null ? 1 : 0) + f.visa.length;
}

export const sameFilters = (a: JobFilters, b: JobFilters) => writeJobFilters("", a) === writeJobFilters("", b);

/** One removable chip per chosen value (country, city, mode…), in URL order. `remove` gives the filters without it. */
export type FilterChip = { group: FilterGroup; value: string; remove: () => JobFilters };
export function activeChips(f: JobFilters): FilterChip[] {
  const out: FilterChip[] = [];
  const without = <K extends keyof JobFilters>(k: K, v: string) => () => ({ ...f, [k]: (f[k] as string[]).filter((x) => x !== v) }) as JobFilters;
  for (const c of f.countries) out.push({ group: "country", value: c, remove: () => ({ ...without("countries", c)(), city: f.countries.length > 1 ? f.city : null }) });
  if (f.city) out.push({ group: "city", value: f.city, remove: () => ({ ...f, city: null }) });
  for (const v of f.modes) out.push({ group: "mode", value: v, remove: without("modes", v) });
  for (const v of f.kinds) out.push({ group: "kind", value: v, remove: without("kinds", v) });
  for (const v of f.areas) out.push({ group: "area", value: v, remove: without("areas", v) });
  for (const v of f.sectors) out.push({ group: "sector", value: v, remove: without("sectors", v) });
  for (const v of f.levels) out.push({ group: "level", value: v, remove: without("levels", v) });
  if (f.min != null) out.push({ group: "pay", value: `min:${f.min}`, remove: () => ({ ...f, min: null, pay: false }) });
  else if (f.pay) out.push({ group: "pay", value: "any", remove: () => ({ ...f, pay: false }) });
  for (const v of f.visa) out.push({ group: "visa", value: v, remove: without("visa", v) });
  return out;
}

/**
 * 02/12 · Facets on the wire without their defaults (empty lists, null, false): about a third of a Vagas row was facet keys.
 * `packFacets` on the server (job-list-texts.ts), `unpackFacets` in the browser (jobs-client.tsx) before any filter reads them.
 */
export function packFacets(f: JobFacets): Partial<JobFacets> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) if (!(v == null || v === false || (Array.isArray(v) && !v.length))) out[k] = v;
  return out as Partial<JobFacets>;
}
export function unpackFacets(f: Partial<JobFacets> | null | undefined): JobFacets | undefined {
  if (!f) return undefined;
  return { countries: [], worldwide: false, city: null, modes: [], kinds: [], areas: [], sectors: [], level: null, pay: null, ad: null, ...f };
}
