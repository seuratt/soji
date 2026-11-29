import { MIN_JOBS_INDEXABLE } from "./job-taxonomy";
import { countryCode, describeLocation } from "./location";
import { priceJobs, statOf, type PayJob } from "./pay-index";

/**
 * Data-driven introduction and FAQ for the job hubs (category, role, language, country, company, pay), traffic plan S6.
 * Every number comes from the open listings the page shows; nothing is invented. A hub with fewer than MIN_JOBS_INDEXABLE
 * open roles is `noindex, follow` and stays out of the sitemap.
 */

/** The single indexing rule for every hub. */
export function hubIndexable(openRoles: number) {
  return openRoles >= MIN_JOBS_INDEXABLE;
}

export type HubFactJob = Pick<PayJob, "company" | "location" | "remote" | "salaryMin" | "salaryMax" | "salaryCurrency" | "referralUrl" | "categories" | "updatedAt"> & {
  /** Job meta; `payCadence: "per_task"` marks per-task pay, which is not an hourly rate. */
  meta?: unknown;
};

export type HubFacts = {
  count: number;
  companies: string[];
  /** Roles with hourly USD pay shown (one per application link). */
  priced: number;
  median: number | null;
  lowest: number | null;
  highest: number | null;
  /** Remote roles open to any country. */
  worldwide: number;
  /** Most common countries named on location-limited roles (English names), at most three. */
  topCountries: string[];
  updatedAt: Date | null;
};

const EN_REGION = new Intl.DisplayNames(["en"], { type: "region" });

/** Country names named on a listing ("United States, UK, or Australia"), as English names; anything that is not a country is dropped. */
function namedCountries(explicit: string[]) {
  const out = new Set<string>();
  for (const token of explicit) {
    for (const part of token.split(/\s+or\s+|^\s*(?:or|and)\s+/i)) {
      const code = part.trim() ? countryCode(part) : undefined;
      if (code) out.add(EN_REGION.of(code) ?? part.trim());
    }
  }
  return [...out];
}

export function hubFacts(jobs: HubFactJob[]): HubFacts {
  // Same rule as everyRoleShowsHourlyPay: only hourly USD rates count (priceJobs drops non-USD, per-task is dropped here).
  const stat = statOf(priceJobs(jobs.filter((j) => payPeriod(j) === "hour")).items);
  const countries = new Map<string, number>();
  let worldwide = 0;
  for (const j of jobs) {
    const info = describeLocation(j.location, j.remote, "en");
    if (j.remote && info.worldwide) worldwide++;
    for (const c of namedCountries(info.explicitCountries)) countries.set(c, (countries.get(c) ?? 0) + 1);
  }
  const times = jobs.map((j) => j.updatedAt.getTime());
  return {
    count: jobs.length,
    companies: [...new Set(jobs.map((j) => j.company))],
    priced: stat?.n ?? 0,
    median: stat?.median ?? null,
    lowest: stat?.lowest ?? null,
    highest: stat?.highest ?? null,
    worldwide,
    topCountries: [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c),
    updatedAt: times.length ? new Date(Math.max(...times)) : null,
  };
}

type PayShown = Pick<HubFactJob, "salaryMin" | "salaryMax" | "salaryCurrency" | "meta">;

/** Pay period of a listing. Stored rates are hourly (JobPosting unitText HOUR, feed period "hour") unless the listing is paid per task. */
function payPeriod(j: PayShown): "hour" | "task" {
  const m = j.meta && typeof j.meta === "object" ? (j.meta as { payCadence?: unknown }) : {};
  return m.payCadence === "per_task" ? "task" : "hour";
}

/** "Paid hourly" may be claimed only when every listed role shows an hourly USD pay range (minimum and maximum). */
export function everyRoleShowsHourlyPay(jobs: PayShown[]) {
  return jobs.length > 0 && jobs.every((j) => !!j.salaryMin && !!j.salaryMax && j.salaryCurrency === "USD" && payPeriod(j) === "hour");
}

/** A translator bound to the `hubIntro` namespace (next-intl `getTranslations` / `createTranslator`). */
export type HubT = (key: string, values?: Record<string, string | number>) => string;

const usd = (n: number) => `$${Math.round(n)}`;

function list(items: string[], locale: string) {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
}

function date(d: Date, locale: string) {
  const o: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" };
  try {
    return new Intl.DateTimeFormat(locale, o).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", o).format(d);
  }
}

/** Country names in the page language ("United States" → "Estados Unidos"). */
const countryList = (f: HubFacts, locale: string) => list(f.topCountries.map((c) => describeLocation(c, true, locale).label), locale);

/** One paragraph (about 120–200 words in English) built only from the hub's open listings. */
export function hubIntro(f: HubFacts, t: HubT, locale: string): string {
  const parts = [
    t("count", { count: f.count, platforms: f.companies.length, companies: list(f.companies, locale) }),
    f.median !== null
      ? t("pay", { priced: f.priced, median: usd(f.median), lowest: usd(f.lowest!), highest: usd(f.highest!) })
      : t("payNone"),
    t("worldwide", { worldwide: f.worldwide }),
    f.topCountries.length ? t("countries", { countries: countryList(f, locale) }) : "",
    f.updatedAt ? t("updated", { date: date(f.updatedAt, locale) }) : "",
    t("method"),
    t("apply"),
  ];
  return parts.filter(Boolean).join(" ");
}

/** Words of a text, ignoring tokens that are only punctuation (French " : ", dashes). */
export const wordCount = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}$]/u.test(w)).length;

/**
 * Answer block at the top of an AI hub (SEO-16): 40–60 words with live numbers and the date, the paragraph an assistant or a
 * featured snippet can quote whole. `topic` is the hub's searched form ("AI training jobs for lawyers"). It also opens the
 * hub's FAQPage.
 */
export function hubAnswer(f: HubFacts, t: HubT, locale: string, topic: string, now: Date = new Date()): string {
  return [
    t("answerOpen", { topic, date: date(f.updatedAt ?? now, locale), count: f.count }),
    f.median !== null ? t("answerPay", { median: usd(f.median), lowest: usd(f.lowest!), highest: usd(f.highest!) }) : t("answerPayNone"),
    t("answerWorldwide", { worldwide: f.worldwide }),
    t("answerClose"),
  ].join(" ");
}

/** Two or three questions answered with the hub's real numbers; a question without a number to give is left out. */
export function hubFaq(f: HubFacts, t: HubT, locale: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  if (f.median !== null) {
    out.push({ q: t("qPay"), a: t("aPay", { priced: f.priced, median: usd(f.median), lowest: usd(f.lowest!), highest: usd(f.highest!) }) });
  }
  if (f.count > 0) {
    const where = f.topCountries.length ? ` ${t("countries", { countries: countryList(f, locale) })}` : "";
    out.push({ q: t("qCountries"), a: t("aCountries", { worldwide: f.worldwide, count: f.count }) + where });
    if (f.updatedAt) {
      out.push({ q: t("qCount"), a: t("aCount", { count: f.count, date: date(f.updatedAt, locale), companies: list(f.companies, locale) }) });
    }
  }
  return out;
}
