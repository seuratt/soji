import { appDb } from "@/lib/app/db";
import { memoizeAsync } from "@/lib/memo";
import { getRoleEntries } from "@/lib/job-collections";
import { COUNTRIES } from "@/lib/tax/countries";
import type { MetadataRoute } from "next";
import { CLUSTERS } from "@/lib/blog-clusters";
import { mergedInto } from "@/lib/article-merges";
import { prisma } from "@/lib/prisma";
import { routing } from "@/i18n/routing";
import { getCollections } from "@/lib/job-collections";
import { getFacetCollections } from "@/lib/facet-collections";
import { localizedUrl, sitemapLanguages } from "@/lib/seo";
import { CV_LOCALES } from "@/lib/cv/constants";
import { getAcademySettings } from "@/lib/academy/settings";
import { getCvSettings } from "@/lib/cv/settings";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { MIN_INDEX_WORDS } from "@/lib/tech-jobs/queries";
import { TECH_LIST_INDEXED } from "@/lib/tech-jobs/copy";
import { worldEnabled } from "@/lib/world/db";
import { WORLD_LIST_INDEXED } from "@/lib/world/copy";
import { PLATFORMS } from "@/lib/platforms";
import { platformJobs, platformPageState } from "@/lib/platform-page";
import { processFor } from "@/lib/platform-process";
import { COMPARE_SLUGS, compareForArticle } from "@/lib/compare";
import { LIVE_LOCALES } from "@/i18n/config";
import { hubIndexable } from "@/lib/hub-intro";
import { worldLastChecked, worldVisaCountries } from "@/lib/world/queries";
import { visaHubPath } from "@/lib/world/visa-copy";
import { getWorldGeoHubsOn, snapshotCityCounts, snapshotCountryCounts } from "@/lib/world/geo-hubs";
import { CITIES_INDEX, COUNTRIES_INDEX, GEO_HUB_INDEXED, sitemapHubs } from "@/lib/world/geo-hub-paths";
import { CITY_MIN_ROLES, cityCounts, cityHubPath } from "@/lib/tech-jobs/cities";
import { PAY_COUNTRIES, payByCountry } from "@/lib/pay-index";
import { APPLY_COUNTRIES, canApplyData, canApplyPath } from "@/lib/can-i-apply";
import { GLOSSARY, rolesUsing } from "@/lib/glossary";
import { listPayReports } from "@/lib/pay-report";
import { rolePagesNoindex } from "@/lib/role-pages-noindex";

export type SitemapEntry = MetadataRoute.Sitemap[number];
type Entry = SitemapEntry;

function latest(dates: (Date | null | undefined)[]) {
  const times = dates.filter((d): d is Date => !!d).map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : undefined;
}

/** One sitemap entry per locale for a logical page, each carrying the full hreflang set. */
function entries(path: string, extra: Omit<Entry, "url" | "alternates">): Entry[] {
  const languages = sitemapLanguages(path);
  return routing.locales.map((locale) => ({
    url: localizedUrl(locale, path),
    alternates: { languages },
    ...extra,
  }));
}

/** Every URL of the site that should be indexed, with its hreflang alternates. Built from the database at request time. */
export async function buildSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const [articles, collections] = await Promise.all([
    prisma.article.findMany({
      where: { published: true },
      select: { slug: true, updatedAt: true },
    }),
    // Active, non-expired jobs + derived category/company pages (default locale is enough
    // for membership; classification is locale-independent).
    getCollections(routing.defaultLocale),
  ]);
  const { jobs, categories, companies } = collections;
  const facets = await getFacetCollections(routing.defaultLocale);

  const jobsUpdated = latest(jobs.map((j) => j.updatedAt));
  const articlesUpdated = latest(articles.map((a) => a.updatedAt));

  // The CV check is only listed while it is switched on, and only in the languages it is written in.
  const cvLive = (await getCvSettings()).enabled;
  const cvLanguages = Object.fromEntries(CV_LOCALES.map((l) => [l, localizedUrl(l, "cv-review")]));
  const cvEntries: Entry[] = cvLive
    ? CV_LOCALES.map((l) => ({ url: localizedUrl(l, "cv-review"), alternates: { languages: { ...cvLanguages, "x-default": localizedUrl("en", "cv-review") } }, changeFrequency: "monthly" as const, priority: 0.7 }))
    : [];

  // The Academy: its sales page and the free modules, only while it is open to the public and only in its three languages.
  const academyEntries: Entry[] = [];
  if ((await getAcademySettings()).enabled) {
    const free = await appDb().academyModule.findMany({ where: { published: true, free: true }, orderBy: { order: "asc" }, select: { slug: true, steps: { select: { order: true } } } }).catch(() => []);
    const paths = ["academy", ...free.flatMap((m) => m.steps.map((s) => `academy/m/${m.slug}/${s.order}`))];
    for (const path of paths) {
      const langs = { ...Object.fromEntries(CV_LOCALES.map((l) => [l, localizedUrl(l, path)])), "x-default": localizedUrl("en", path) };
      for (const l of CV_LOCALES) academyEntries.push({ url: localizedUrl(l, path), alternates: { languages: langs }, changeFrequency: "monthly" as const, priority: path === "academy" ? 0.7 : 0.5 });
    }
  }

  const out: Entry[] = [
    ...cvEntries,
    ...academyEntries,
    ...entries("", { lastModified: latest([jobsUpdated, articlesUpdated]), changeFrequency: "daily", priority: 1 }),
    ...entries("jobs", { lastModified: jobsUpdated, changeFrequency: "daily", priority: 0.9 }),
    ...entries("blog", { lastModified: articlesUpdated, changeFrequency: "weekly", priority: 0.7 }),
    ...entries("pay-index", { lastModified: jobsUpdated, changeFrequency: "weekly", priority: 0.8 }),
    ...entries("pro", { lastModified: new Date("2026-12-11"), changeFrequency: "weekly", priority: 0.8 }),
    ...entries("pro/how-matching-works", { lastModified: new Date("2026-12-11"), changeFrequency: "monthly", priority: 0.6 }),
    // Free public tools (spec 2026-11-18 §15)
    ...["tools", "tools/scam-check", "tools/task-rate", "tools/tax-set-aside", "tools/payout-compare", "tools/application-message", "tools/platform-kit"].flatMap((p) =>
      entries(p, { lastModified: new Date("2026-11-18"), changeFrequency: "monthly", priority: p === "tools" ? 0.7 : 0.6 }),
    ),
    ...entries("open-data", { lastModified: new Date("2026-11-05"), changeFrequency: "monthly", priority: 0.7 }),
    ...CLUSTERS.flatMap((c) => entries(`blog/category/${c}`, { lastModified: articlesUpdated, changeFrequency: "weekly", priority: 0.6 })),
    ...entries("platforms", { lastModified: latest([jobsUpdated, articlesUpdated]), changeFrequency: "weekly", priority: 0.8 }),
    // Platform comparisons (SEO-20): all initial pairs, canonical order, 7 languages.
    ...COMPARE_SLUGS.flatMap((slug) => entries(`compare/${slug}`, { lastModified: jobsUpdated, changeFrequency: "daily", priority: 0.6 })),
    // Platform data pages (SEO-19): only those with open roles or at least two sourced facts are indexed.
    ...PLATFORMS.filter((p) => platformPageState(platformJobs(jobs, p).length, processFor(p.id), false) === "index").flatMap((p) =>
      entries(`platforms/${p.id}`, { lastModified: latest(platformJobs(jobs, p).map((j) => j.updatedAt)) ?? jobsUpdated, changeFrequency: "daily", priority: 0.7 }),
    ),
    ...entries("freelance-calculator", { lastModified: new Date("2026-10-14"), changeFrequency: "monthly", priority: 0.7 }),
    ...COUNTRIES.flatMap((c) =>
      entries(`freelance-calculator/${c.slug}`, { lastModified: new Date("2026-10-14"), changeFrequency: "monthly", priority: 0.6 }),
    ),
    // Static pages: no lastModified rather than a fake one.
    ...["about", "about/pedro-serra", "privacy", "terms"].flatMap((p) =>
      entries(p, { changeFrequency: "yearly", priority: 0.3 }),
    ),
  ];

  // Aggregator pages — only those with enough jobs (thin pages are noindex and excluded).
  for (const c of categories.filter((c) => c.indexable)) {
    out.push(
      ...entries(`jobs/category/${c.category.slug}`, {
        lastModified: c.lastModified ?? undefined,
        changeFrequency: "daily",
        priority: 0.8,
      }),
    );
  }
  for (const r of (await getRoleEntries(routing.defaultLocale)).filter((r) => r.indexable)) {
    out.push(
      ...entries(`jobs/role/${r.role.slug}`, {
        lastModified: r.lastModified ?? undefined,
        changeFrequency: "daily",
        priority: 0.8,
      }),
    );
  }
  for (const c of companies.filter((c) => c.indexable)) {
    out.push(
      ...entries(`jobs/company/${c.slug}`, {
        lastModified: c.lastModified ?? undefined,
        changeFrequency: "daily",
        priority: 0.8,
      }),
    );
  }

  // Facet pages (language / pay / country / new this week): only those with enough jobs.
  const facetEntry = (path: string, lm: Date | null) =>
    entries(path, { lastModified: lm ?? undefined, changeFrequency: "daily", priority: 0.7 });
  for (const f of facets.languages.filter((x) => x.indexable)) out.push(...facetEntry(`jobs/language/${f.facet.slug}`, f.lastModified));
  for (const f of facets.pay.filter((x) => x.indexable)) out.push(...facetEntry(`jobs/pay/${f.band}`, f.lastModified));
  for (const f of facets.countries) {
    const path = `jobs/country/${f.facet.slug}`;
    if (f.indexing === "all") out.push(...facetEntry(path, f.lastModified));
    // Priority markets (country-hubs.ts) are indexed in English only: one URL, no hreflang.
    else if (f.indexing === "en") out.push({ url: localizedUrl("en", path), lastModified: f.lastModified ?? undefined, changeFrequency: "daily", priority: 0.7 });
  }
  if (facets.newest.count > 0) out.push(...facetEntry("jobs/new", facets.newest.lastModified));

  for (const job of jobs) {
    out.push(
      ...entries(`jobs/${job.slug}`, {
        lastModified: job.updatedAt,
        changeFrequency: "daily",
        priority: 0.9,
      }),
    );
  }
  for (const article of articles) {
    if (mergedInto(article.slug)) continue; // merged duplicates redirect (traffic plan P4)
    if (compareForArticle(article.slug)) continue; // moved to its comparison page (SEO-20)
    out.push(
      ...entries(`blog/${article.slug}`, {
        lastModified: article.updatedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      }),
    );
  }

  // "Can I apply from…?" (SEO-28): the tool and every country page with enough open roles (hubIndexable), in all 7 languages.
  out.push(...entries("tools/can-i-apply", { lastModified: jobsUpdated, changeFrequency: "weekly", priority: 0.7 }));
  for (const c of APPLY_COUNTRIES) {
    const d = canApplyData(jobs, c.iso);
    if (d.indexable) out.push(...entries(canApplyPath(c.slug).slice(1), { lastModified: d.lastUpdated ?? undefined, changeFrequency: "daily", priority: 0.7 }));
  }
  // Pay by country (SEO-26): only the countries whose median rests on at least MIN_N priced roles (the others are noindex).
  for (const c of PAY_COUNTRIES) {
    const pay = payByCountry(jobs, c.iso);
    if (pay.indexable) out.push(...entries(`pay/${c.slug}`, { lastModified: pay.lastUpdated ?? undefined, changeFrequency: "weekly", priority: 0.7 }));
  }

  // Glossary (SEO-27): the index and every term, in every language (static definitions).
  out.push(...entries("glossary", { changeFrequency: "monthly", priority: 0.6 }));
  for (const t of GLOSSARY) out.push(...entries(`glossary/${t.slug}`, { lastModified: latest(rolesUsing(t, jobs).map((j) => j.updatedAt)), changeFrequency: "weekly", priority: 0.6 }));

  // Monthly pay reports (SEO-31): final editions only (a local preview is noindex), and the index once one exists.
  const reports = (await listPayReports()).filter((r) => !r.preview);
  if (reports.length) {
    out.push(...entries("reports", { lastModified: new Date(reports[0].asOf), changeFrequency: "monthly", priority: 0.6 }));
    for (const r of reports) out.push(...entries(`reports/ai-training-pay/${r.month}`, { lastModified: new Date(r.asOf), changeFrequency: "yearly", priority: 0.6 }));
  }

  // Tech & Startups (spec §9/§15): only while the section is public. Listing in EN/PT/ES; role pages in English with a real description.
  // With role_pages_noindex on, their lists and country/city/visa hubs leave the sitemap too (diagnosis 2026-12-22): what is submitted is the AI side.
  const roleListsOut = await rolePagesNoindex();
  if (!roleListsOut && (await getTechSettings()).publicOn) {
    const tech = await prisma.techJob.findMany({ where: { closedAt: null, words: { gte: MIN_INDEX_WORDS } }, select: { slug: true, lastSeenAt: true } });
    const listLangs = Object.fromEntries([...TECH_LIST_INDEXED.map((l) => [l, localizedUrl(l, "jobs/tech-startups")]), ["x-default", localizedUrl("en", "jobs/tech-startups")]]);
    for (const l of TECH_LIST_INDEXED) out.push({ url: localizedUrl(l, "jobs/tech-startups"), alternates: { languages: listLangs }, lastModified: latest(tech.map((t) => t.lastSeenAt)), changeFrequency: "daily", priority: 0.6 });
    for (const t of tech) out.push({ url: localizedUrl("en", `jobs/tech-startups/${t.slug}`), lastModified: t.lastSeenAt, changeFrequency: "daily", priority: 0.5 });
    // City hubs (SEO-24): cities with CITY_MIN_ROLES+ roles, in all 7 languages (fully translated). They read the Worldwide database; an error leaves them out.
    const cities = worldEnabled() ? (await cityCounts().catch(() => [])).filter((x) => x.n >= CITY_MIN_ROLES && hubIndexable(x.n)) : [];
    for (const x of cities) {
      const path = cityHubPath(x.city.slug).slice(1);
      const langs = Object.fromEntries([...LIVE_LOCALES.map((l) => [l, localizedUrl(l, path)]), ["x-default", localizedUrl("en", path)]]);
      for (const l of LIVE_LOCALES) out.push({ url: localizedUrl(l, path), alternates: { languages: langs }, lastModified: new Date(), changeFrequency: "daily", priority: 0.6 });
    }
  }

  // Worldwide Jobs listing in EN/PT/ES (its role pages are in the world-N files, see /sitemaps/[name]); nothing while role_pages_noindex is on.
  if (!roleListsOut && worldEnabled()) {
    const worldLangs = Object.fromEntries([...WORLD_LIST_INDEXED.map((l) => [l, localizedUrl(l, "jobs/worldwide")]), ["x-default", localizedUrl("en", "jobs/worldwide")]]);
    // Same date as the list's visible "Updated" line (SEO-08), not the time of the sitemap request.
    const checked = await worldLastChecked().catch(() => null);
    for (const l of WORLD_LIST_INDEXED) out.push({ url: localizedUrl(l, "jobs/worldwide"), alternates: { languages: worldLangs }, lastModified: checked ?? undefined, changeFrequency: "daily", priority: 0.6 });
    // Visa sponsorship hubs (SEO-22): countries with enough roles (hubIndexable), in all 7 languages (fully translated). A database error leaves them out.
    for (const v of (await worldVisaCountries().catch(() => [])).filter((x) => hubIndexable(x.n))) {
      const path = visaHubPath(v.code).slice(1);
      const langs = Object.fromEntries([...LIVE_LOCALES.map((l) => [l, localizedUrl(l, path)]), ["x-default", localizedUrl("en", path)]]);
      for (const l of LIVE_LOCALES) out.push({ url: localizedUrl(l, path), alternates: { languages: langs }, lastModified: new Date(), changeFrequency: "daily", priority: 0.6 });
    }
    // Country and city hubs (switch world_geo_hubs): indexable ones only, capped, plus their A–Z pages. Snapshot counts only.
    if (await getWorldGeoHubsOn()) out.push(...geoHubEntries(await snapshotCountryCounts().catch(() => []), await snapshotCityCounts().catch(() => ({}))));
  }

  return out;
}


/** Sitemap entries of the Worldwide country/city hubs in EN/PT/ES (GEO_HUB_INDEXED; geo-hub-paths.ts sitemapHubs). */
export function geoHubEntries(counts: Parameters<typeof sitemapHubs>[0], cities: Parameters<typeof sitemapHubs>[1], env: NodeJS.ProcessEnv = process.env): MetadataRoute.Sitemap {
  const hubs = sitemapHubs(counts, cities, env);
  const paths = [...hubs.countries, ...hubs.cities];
  if (hubs.countries.length) paths.push(COUNTRIES_INDEX);
  if (hubs.cities.length) paths.push(CITIES_INDEX);
  const out: MetadataRoute.Sitemap = [];
  for (const p of paths) {
    const path = p.slice(1);
    const langs = Object.fromEntries([...GEO_HUB_INDEXED.map((l) => [l, localizedUrl(l, path)]), ["x-default", localizedUrl("en", path)]]);
    for (const l of GEO_HUB_INDEXED) out.push({ url: localizedUrl(l, path), alternates: { languages: langs }, lastModified: new Date(), changeFrequency: "daily", priority: 0.6 });
  }
  return out;
}

/**
 * The same entries for every sitemap request for ten minutes. A crawler that reads the index and then its 28 children would otherwise
 * make the server rebuild the whole list (many database reads) 29 times in a row.
 */
export const getSitemapEntries = memoizeAsync(buildSitemapEntries, 10 * 60 * 1000);
