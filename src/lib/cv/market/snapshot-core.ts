import type { MarketJob, Workplace } from "./types";

export type MarketSnapshot = {
  updatedAt: string;
  total: number;
  /** Roles open to anyone, anywhere: they count for every country. */
  worldwideRemote: number;
  /** Per country: remote roles that list it, and hybrid / on-site roles with an office there. */
  byCountry: Record<string, Record<Workplace, number>>;
};

export const emptyCounts = (): Record<Workplace, number> => ({ remote: 0, hybrid: 0, onsite: 0 });

/** Counts of the roles that are open today, per country and kind of workplace. Counts only: nothing about a role leaves the sources. */
export function countJobs(jobs: MarketJob[], now = new Date()): MarketSnapshot {
  const by: Record<string, Record<Workplace, number>> = {};
  let worldwideRemote = 0;
  for (const j of jobs) {
    const kind: Workplace = j.workplace ?? (j.remote ? "remote" : "onsite");
    if (j.countries === "worldwide") {
      if (kind === "remote") worldwideRemote++;
      continue;
    }
    for (const c of new Set(j.countries)) (by[c] ??= emptyCounts())[kind]++;
  }
  return { updatedAt: now.toISOString(), total: jobs.length, worldwideRemote, byCountry: by };
}


/** What to tell a person about their countries: remote roles open to them (their country plus worldwide ones), hybrid and on-site ones in those countries. */
export function countsFor(s: MarketSnapshot | null, countries: string[], anywhere: boolean): Record<Workplace, number> | null {
  if (!s) return null;
  const out = emptyCounts();
  out.remote = s.worldwideRemote;
  for (const c of countries) {
    const row = s.byCountry[c];
    if (!row) continue;
    out.remote += row.remote;
    out.hybrid += row.hybrid;
    out.onsite += row.onsite;
  }
  if (anywhere && countries.length === 0) return { ...emptyCounts(), remote: s.worldwideRemote };
  return out;
}
