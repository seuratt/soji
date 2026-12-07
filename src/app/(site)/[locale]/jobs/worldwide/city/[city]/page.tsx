import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { CITIES, cityHubPath, cityName } from "@/lib/tech-jobs/cities";
import { COUNTRY_FACETS } from "@/lib/job-facets";
import { getCountryCollection } from "@/lib/facet-collections";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { WORLD_LIST, worldListPath } from "@/lib/world/copy";
import { formatWorldSalary } from "@/lib/world/filter-copy";
import { countryName } from "@/lib/world/visa-copy";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";
import { getWorldGeoHubsOn, snapshotCityCounts, snapshotCountryCounts, worldCityHub } from "@/lib/world/geo-hubs";
import { CITIES_INDEX, countryHubPath, geoHubIndexable, GEO_HUB_INDEXED, sameName, worldCityHubPath } from "@/lib/world/geo-hub-paths";

// Built on first request, then kept 10 minutes (ISR).
export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; city: string }>;

async function load(slug: string) {
  if (!worldEnabled() || !(await getWorldGeoHubsOn())) return null;
  try {
    const hub = await worldCityHub(slug.toLowerCase());
    return hub && hub.jobs.length ? hub : null;
  } catch (e) {
    console.error("[world] city hub failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    markWorldDown(e);
    throw e;
  }
}

/** "Singapura, Singapura" / "Singapour (Singapour)": a city-state names itself once. */
const cityStateOnce = (text: string, name: string, country: string) =>
  sameName(name, country) ? text.replace(`${name}, ${country}`, name).replace(`${name} (${country})`, name) : text;

const fmt = (n: number, locale: string) => n.toLocaleString(locale === "pt" ? "pt-PT" : locale);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, city } = await params;
  const hub = await load(city).catch(() => null);
  if (!hub) return { robots: { index: false } };
  const g = geoHubCopy(locale);
  const name = cityName(hub.city, locale);
  const title = g.cityTitle(name);
  const meta = g.cityMeta(fmt(hub.n, locale), name);
  const path = worldCityHubPath(hub.city.slug).slice(1);
  const index = GEO_HUB_INDEXED.includes(locale) && geoHubIndexable(hub.n);
  return {
    title,
    description: meta,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      // Self-canonical; the Tech & Startups city hub (startup boards only) is a different page and links here.
      canonical: localizedPath(locale, path),
      languages: !index ? undefined : Object.fromEntries([...GEO_HUB_INDEXED.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]),
    },
    openGraph: { title, description: meta, url: localizedUrl(locale, path) },
  };
}

export default async function WorldCityHubPage({ params }: { params: Params }) {
  const { locale, city: slug } = await params;
  setRequestLocale(locale);
  const hub = await load(slug);
  if (!hub) notFound();
  const { city } = hub;
  if (slug !== city.slug) permanentRedirect(`${locale === "en" ? "" : `/${locale}`}${worldCityHubPath(city.slug)}`);
  const g = geoHubCopy(locale);
  const name = cityName(city, locale);
  const title = g.cityTitle(name);
  const country = countryName(city.country, locale);
  const path = worldCityHubPath(city.slug).slice(1);
  const countryHub = (await snapshotCountryCounts()).some((c) => c.code === city.country);
  const techOpen = (await getTechSettings()).publicOn;
  const card = (j: (typeof hub.jobs)[number]) => ({
    slug: j.slug,
    href: `${WORLD_LIST}/${j.slug}`,
    company: j.company, location: j.location, remote: j.workMode === "remote",
    salaryMin: null, salaryMax: null, salaryCurrency: "USD", salaryText: formatWorldSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, locale),
    title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false,
    badge: j.copies ? g.moreLocations(j.copies) : undefined,
  });
  const listHref = `${worldListPath(locale)}?loc=${encodeURIComponent(city.match[0])}`;
  // A thin hub points to other cities of the country and the AI projects page of the country (when it has roles).
  const thin = !geoHubIndexable(hub.n) || hub.jobs.length < 6;
  const sums = thin ? await snapshotCityCounts() : {};
  const otherCities = thin ? CITIES.filter((c) => c.country === city.country && c.slug !== city.slug && (sums[c.slug]?.n ?? 0) > 0).slice(0, 4) : [];
  const aiFacet = thin ? COUNTRY_FACETS.find((f) => f.iso === city.country) : undefined;
  const ai = aiFacet && (await getCountryCollection(aiFacet.slug, locale).catch(() => null)) ? aiFacet : undefined;
  const crumbs = breadcrumbJsonLd([
    { name: g.section, url: localizedUrl(locale, WORLD_LIST.slice(1)) },
    { name: g.cities, url: localizedUrl(locale, CITIES_INDEX.slice(1)) },
    { name: title, url: localizedUrl(locale, path) },
  ]);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={WORLD_LIST} className="hover:text-text hover:underline">{g.section}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <Link href={CITIES_INDEX} className="hover:text-text hover:underline">{g.cities}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{name}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{title}</h1>
        <a href={listHref} className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">{g.seeAll(fmt(hub.n, locale))} →</a>
      </div>
      <p className="mt-4 line-clamp-3 max-w-2xl rounded-2xl border border-surface-border bg-surface p-4 text-text sm:line-clamp-none sm:p-5">
        {cityStateOnce(g.cityAnswer(fmt(hub.n, locale), name, country, hub.checked ? formatDate(hub.checked, locale) : null), name, country)}
      </p>
      <ul className="mt-6 flex flex-wrap gap-2 text-sm">
        {countryHub && <li><Link href={countryHubPath(city.country)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.countryTitle(city.country, country)}</Link></li>}
        {techOpen && <li><Link href={cityHubPath(city.slug)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.tech(name)}</Link></li>}
      </ul>
      <h2 className="mt-12 text-xl font-semibold text-text">{g.newest}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {hub.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
      </div>
      {hub.n > hub.jobs.length && (
        <p className="mt-8"><a href={listHref} className="font-semibold text-accent-strong hover:underline">{g.seeAll(fmt(hub.n, locale))} →</a></p>
      )}
      {thin && (ai || otherCities.length > 0) && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold text-text">{g.moreWays}</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {otherCities.map((c) => <li key={c.slug}><Link href={worldCityHubPath(c.slug)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.cityTitle(cityName(c, locale))}</Link></li>)}
            {ai && <li><Link href={`/jobs/country/${ai.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.ai(city.country)}</Link></li>}
          </ul>
        </section>
      )}
    </Container>
  );
}
