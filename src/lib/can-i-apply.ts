import { COUNTRY_FACETS } from "./job-facets";
import { openToCountry, PAY_COUNTRIES, payByCountry, platformOf, type PayJob } from "./pay-index";
import { describeLocation } from "./location";
import { hubIndexable } from "./hub-intro";

/**
 * "Can I apply from {country}?" (ticket SEO-28): which open AI roles accept applicants from one country, on which platforms,
 * and what they pay. Same eligibility rule as the pay-by-country pages (openToCountry: worldwide, or the country is named or
 * implied by a region), so the two pages never disagree. A country page is indexed with at least MIN_JOBS_INDEXABLE open roles
 * (hubIndexable); with none it is a 404.
 */
export type ApplyCountry = { slug: string; iso: string };

/** The job-country markets plus the pay-by-country markets (Malaysia), one entry per country, English slug. */
export const APPLY_COUNTRIES: ApplyCountry[] = [
  ...COUNTRY_FACETS.map((c) => ({ slug: c.slug, iso: c.iso })),
  ...PAY_COUNTRIES.filter((p) => !COUNTRY_FACETS.some((c) => c.iso === p.iso)).map((p) => ({ slug: p.slug, iso: p.iso })),
];

export const getApplyCountry = (slug: string) => APPLY_COUNTRIES.find((c) => c.slug === slug) ?? null;
export const applyCountryByIso = (iso: string) => APPLY_COUNTRIES.find((c) => c.iso === iso.toUpperCase()) ?? null;
export const CAN_APPLY_BASE = "/tools/can-i-apply";
export const canApplyPath = (slug: string) => `${CAN_APPLY_BASE}/${slug}`;

/** Roles listed on a country page (the newest first); the platform counts cover all of them. */
export const CAN_APPLY_LIST = 24;

/** Everything a country page shows, from the open AI roles only. `jobs` are getActiveJobs() rows (newest first). */
export function canApplyData<J extends PayJob>(jobs: J[], iso: string) {
  const open = jobs.filter((j) => openToCountry(j, iso));
  const worldwide = open.filter((j) => describeLocation(j.location, true, "en").worldwide).length;
  const platforms = new Map<string, number>();
  for (const j of open) platforms.set(platformOf(j.company), (platforms.get(platformOf(j.company)) ?? 0) + 1);
  const pay = payByCountry(jobs, iso);
  const pc = PAY_COUNTRIES.find((p) => p.iso === iso);
  return {
    open: open.length,
    worldwide,
    platforms: [...platforms.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    roles: open.slice(0, CAN_APPLY_LIST),
    /** Median hourly pay, only when it rests on MIN_N priced roles (the pay page's own rule). */
    pay: pay.indexable && pay.overall ? pay.overall : null,
    /** Link to /pay/{slug} only when that page is indexable. */
    payPage: pc && pay.indexable ? `/pay/${pc.slug}` : null,
    indexable: hubIndexable(open.length),
    lastUpdated: pay.lastUpdated,
  };
}

export type CanApplyData = ReturnType<typeof canApplyData>;
