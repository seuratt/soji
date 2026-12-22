import { getActiveJobs } from "./jobs";
import {
  COUNTRY_FACETS,
  LANGUAGE_FACETS,
  PAY_BANDS,
  eligibility,
  getCountryFacet,
  getLanguageFacet,
  getPayBand,
} from "./job-facets";
import { collectionStats } from "./job-collections";
import { hubIndexable } from "./hub-intro";
import { countryIndexedIn, countryIndexing } from "./country-hubs";

type ActiveJob = Awaited<ReturnType<typeof getActiveJobs>>[number];

const DAY = 24 * 60 * 60 * 1000;
const NEW_MAX = 48;

const lastModified = (jobs: ActiveJob[]) =>
  jobs.length ? new Date(Math.max(...jobs.map((j) => j.updatedAt.getTime()))) : null;

const payOf = (j: ActiveJob) => j.salaryMin ?? j.salaryMax ?? 0;

/* ---------- membership rules ---------- */

function languageJobs(jobs: ActiveJob[], slug: string) {
  return jobs.filter((j) => j.languages.includes(slug));
}

function payJobs(jobs: ActiveJob[], band: number) {
  return jobs
    .filter((j) => (j.salaryMin ?? 0) >= band)
    .sort((a, b) => (b.salaryMax ?? payOf(b)) - (a.salaryMax ?? payOf(a)));
}

/** Country page: roles specific to the market first, then roles open worldwide. */
function countryJobs(jobs: ActiveJob[], slug: string) {
  const f = getCountryFacet(slug);
  if (!f) return null;
  const specific: ActiveJob[] = [];
  const open: ActiveJob[] = [];
  // "Own" roles: name the country explicitly or need the local language (not just a region like "Europe").
  let own = 0;
  for (const j of jobs) {
    const e = eligibility(j);
    if (e.onsite) continue;
    const inList = !e.worldwide && e.countries.includes(f.name);
    const localLanguage = f.languages.some((l) => j.languages.includes(l));
    if (inList || localLanguage) {
      specific.push(j);
      if (e.explicit.includes(f.name) || localLanguage) own++;
    } else if (e.worldwide) open.push(j);
  }
  return { facet: f, specific, open, own };
}

function newJobs(jobs: ActiveJob[]) {
  const now = Date.now();
  const recent = (days: number) =>
    jobs.filter((j) => now - j.createdAt.getTime() <= days * DAY).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const week = recent(7);
  if (week.length >= 6) return { jobs: week.slice(0, NEW_MAX), days: 7 as const, total: week.length };
  const month = recent(30);
  return { jobs: month.slice(0, NEW_MAX), days: 30 as const, total: month.length };
}

/* ---------- everything linkable / sitemap-able ---------- */

export async function getFacetCollections(locale: string) {
  const jobs = await getActiveJobs(locale);

  const languages = LANGUAGE_FACETS.map((f) => {
    const list = languageJobs(jobs, f.slug);
    return { facet: f, count: list.length, indexable: hubIndexable(list.length), lastModified: lastModified(list) };
  }).filter((x) => x.count > 0);

  const pay = PAY_BANDS.map((band) => {
    const list = payJobs(jobs, band);
    return { band, count: list.length, indexable: hubIndexable(list.length), lastModified: lastModified(list) };
  }).filter((x) => x.count > 0);

  const countries = COUNTRY_FACETS.map((f) => {
    const c = countryJobs(jobs, f.slug)!;
    const indexing = countryIndexing(f.slug, c.own, c.specific.length + c.open.length);
    return {
      facet: f,
      specific: c.specific.length,
      // Indexed only when enough roles are genuinely specific to the market, or for a priority market in English (country-hubs.ts).
      indexing,
      indexable: countryIndexedIn(indexing, locale),
      lastModified: lastModified([...c.specific, ...c.open]),
    };
  }).filter((x) => x.specific > 0 || x.indexing !== "none");

  const fresh = newJobs(jobs);
  return {
    languages,
    pay,
    countries,
    newest: { count: fresh.total, days: fresh.days, lastModified: lastModified(fresh.jobs) },
  };
}

/* ---------- single collections (page data) ---------- */

export async function getLanguageCollection(slug: string, locale: string) {
  const facet = getLanguageFacet(slug);
  if (!facet) return null;
  const list = languageJobs(await getActiveJobs(locale), slug);
  if (!list.length) return null;
  return { facet, jobs: list, stats: collectionStats(list), indexable: hubIndexable(list.length) };
}

export async function getPayCollection(slug: string, locale: string) {
  const band = getPayBand(slug);
  if (!band) return null;
  const list = payJobs(await getActiveJobs(locale), band);
  if (!list.length) return null;
  return { band, jobs: list, stats: collectionStats(list), indexable: hubIndexable(list.length) };
}

export async function getCountryCollection(slug: string, locale: string) {
  const c = countryJobs(await getActiveJobs(locale), slug);
  if (!c) return null;
  const jobs = [...c.specific, ...c.open];
  const indexing = countryIndexing(slug, c.own, jobs.length);
  // No role of its own: no page, except a priority market, whose indexed page must not turn into a 404 when its last local role closes.
  if (c.specific.length === 0 && indexing === "none") return null;
  return {
    facet: c.facet,
    jobs,
    specificCount: c.specific.length,
    openCount: c.open.length,
    stats: collectionStats(jobs),
    indexing,
    indexable: countryIndexedIn(indexing, locale),
  };
}

export async function getNewCollection(locale: string) {
  const r = newJobs(await getActiveJobs(locale));
  if (!r.jobs.length) return null;
  return { jobs: r.jobs, days: r.days, total: r.total, stats: collectionStats(r.jobs) };
}
