import { cache } from "react";
import { getActiveJobs, getSlimActiveJobs } from "./jobs";
import { JOB_CATEGORIES, type JobCategory } from "./job-taxonomy";
import { countryCode, describeLocation } from "./location";

/** A group (field / platform / eligibility) is only published with at least this many priced roles. */
export const MIN_N = 5;
/** Same thresholds as the /jobs/pay/<band> pages (those filter on the minimum of the range). */
export const PAY_LEVELS = [25, 50, 75, 100, 150] as const;

export type PayJob = {
  company: string;
  location: string;
  remote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  referralUrl: string;
  categories: string[];
  updatedAt: Date;
};

export type PayStat = {
  n: number;
  median: number;
  p25: number;
  p75: number;
  /** 90th percentile of the highest pay of each role. */
  top: number;
  lowest: number;
  highest: number;
};

type Priced = { job: PayJob; low: number; high: number; mid: number };

function percentile(sorted: number[], p: number) {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Roles with hourly USD pay shown, one per application link (duplicates removed). */
export function priceJobs(jobs: PayJob[]) {
  const seen = new Set<string>();
  const items: Priced[] = [];
  let duplicates = 0;
  for (const job of jobs) {
    if (job.salaryCurrency !== "USD") continue;
    const a = job.salaryMin ?? job.salaryMax;
    const b = job.salaryMax ?? job.salaryMin;
    if (!a || !b) continue;
    if (seen.has(job.referralUrl)) {
      duplicates++;
      continue;
    }
    seen.add(job.referralUrl);
    items.push({ job, low: Math.min(a, b), high: Math.max(a, b), mid: (a + b) / 2 });
  }
  return { items, duplicates };
}

export function statOf(items: Priced[]): PayStat | null {
  if (items.length === 0) return null;
  const mids = items.map((i) => i.mid).sort((x, y) => x - y);
  const highs = items.map((i) => i.high).sort((x, y) => x - y);
  return {
    n: items.length,
    median: percentile(mids, 0.5),
    p25: percentile(mids, 0.25),
    p75: percentile(mids, 0.75),
    top: percentile(highs, 0.9),
    lowest: Math.min(...items.map((i) => i.low)),
    highest: highs[highs.length - 1],
  };
}

export function platformOf(company: string) {
  if (/mercor/i.test(company)) return "Mercor";
  if (/micro1/i.test(company)) return "Micro1";
  return company;
}

export function computePayIndex(jobs: PayJob[], locale: string) {
  const { items, duplicates } = priceJobs(jobs);
  const overall = statOf(items);

  const fields = JOB_CATEGORIES.map((category) => ({
    category,
    stat: statOf(items.filter((i) => i.job.categories.includes(category.slug))),
  }))
    .filter((f): f is { category: JobCategory; stat: PayStat } => !!f.stat && f.stat.n >= MIN_N)
    .sort((a, b) => b.stat.median - a.stat.median);

  const byPlatform = new Map<string, Priced[]>();
  for (const i of items) {
    const key = platformOf(i.job.company);
    byPlatform.set(key, [...(byPlatform.get(key) ?? []), i]);
  }
  const platforms = [...byPlatform.entries()]
    .map(([name, list]) => ({ name, stat: statOf(list)! }))
    .filter((p) => p.stat.n >= MIN_N)
    .sort((a, b) => b.stat.n - a.stat.n);

  const worldwide: Priced[] = [];
  const restricted: Priced[] = [];
  for (const i of items) {
    const place = describeLocation(i.job.location, i.job.remote, locale);
    (place.worldwide ? worldwide : restricted).push(i);
  }
  const scopes = {
    worldwide: statOf(worldwide),
    restricted: statOf(restricted),
  };

  const levels = PAY_LEVELS.map((level) => {
    const count = items.filter((i) => i.low >= level).length;
    return { level, count, share: items.length ? count / items.length : 0 };
  });

  const lastUpdated = items.length ? new Date(Math.max(...items.map((i) => i.job.updatedAt.getTime()))) : null;

  return { overall, fields, platforms, scopes, levels, duplicates, lastUpdated, withoutPay: jobs.length - items.length - duplicates };
}

export type PayIndex = ReturnType<typeof computePayIndex>;

/* ------------------------------ pay by country (SEO-26) ------------------------------ */

/** Countries with their own pay page (search demand + traffic). `name` is the English name; matching uses the ISO code. */
export const PAY_COUNTRIES = [
  { slug: "india", iso: "IN" },
  { slug: "philippines", iso: "PH" },
  { slug: "united-kingdom", iso: "GB" },
  { slug: "united-states", iso: "US" },
  { slug: "brazil", iso: "BR" },
  { slug: "portugal", iso: "PT" },
  { slug: "mexico", iso: "MX" },
  { slug: "nigeria", iso: "NG" },
  { slug: "kenya", iso: "KE" },
  { slug: "egypt", iso: "EG" },
  { slug: "south-africa", iso: "ZA" },
  { slug: "malaysia", iso: "MY" },
  { slug: "canada", iso: "CA" },
  // Pedro 2026-11-29: France added after the review (its page stays noindex while fewer than MIN_N priced roles accept it).
  { slug: "france", iso: "FR" },
] as const;
export type PayCountry = (typeof PAY_COUNTRIES)[number];

export const getPayCountry = (slug: string): PayCountry | undefined => PAY_COUNTRIES.find((c) => c.slug === slug);

/** A remote role open to applicants in the country: worldwide, or the country is named or implied by a region ("Europe"). */
export function openToCountry(job: Pick<PayJob, "location" | "remote">, iso: string) {
  if (!job.remote) return false;
  const place = describeLocation(job.location, true, "en");
  return place.worldwide || place.countries.some((c) => countryCode(c) === iso);
}

/** Pay of the open AI roles that accept applicants in one country (incl. worldwide ones): overall, by field, and how many are worldwide. */
export function payByCountry(jobs: PayJob[], iso: string) {
  const open = jobs.filter((j) => openToCountry(j, iso));
  const worldwide = open.filter((j) => describeLocation(j.location, true, "en").worldwide).length;
  const { items } = priceJobs(open);
  const fields = JOB_CATEGORIES.map((category) => ({ category, stat: statOf(items.filter((i) => i.job.categories.includes(category.slug))) }))
    .filter((f): f is { category: JobCategory; stat: PayStat } => !!f.stat && f.stat.n >= MIN_N)
    .sort((a, b) => b.stat.median - a.stat.median);
  const times = open.map((j) => j.updatedAt.getTime());
  return {
    open: open.length,
    worldwide,
    overall: statOf(items),
    fields,
    /** A country page is indexed only when its median rests on at least MIN_N priced roles. */
    indexable: items.length >= MIN_N,
    lastUpdated: times.length ? new Date(Math.max(...times)) : null,
  };
}

export type CountryPay = ReturnType<typeof payByCountry>;

/** Per-request memoised country pay (page + metadata share one read). */
/** Per-request memoised country pay from the shared slim catalogue (one read per 5 minutes for all country pages, F5-3). */
export const getCountryPay = cache(async (iso: string, locale: string) => payByCountry(await getSlimActiveJobs(locale), iso));

/** Per-request memoised: the page and its metadata share one database read. */
export const getPayIndex = cache(async (locale: string) => {
  const jobs = await getActiveJobs(locale);
  return computePayIndex(jobs, locale);
});

export const usd = (n: number) => `$${Math.round(n)}`;
