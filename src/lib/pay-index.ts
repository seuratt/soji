import { cache } from "react";
import { getActiveJobs } from "./jobs";
import { JOB_CATEGORIES, type JobCategory } from "./job-taxonomy";
import { describeLocation } from "./location";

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

/** Per-request memoised: the page and its metadata share one database read. */
export const getPayIndex = cache(async (locale: string) => {
  const jobs = await getActiveJobs(locale);
  return computePayIndex(jobs, locale);
});

export const usd = (n: number) => `$${Math.round(n)}`;
