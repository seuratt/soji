import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { CITIES, cityName } from "@/lib/tech-jobs/cities";
import { hiddenCountry } from "@/lib/geo/guard";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { WORLD_LIST, worldListPath } from "@/lib/world/copy";
import { formatWorldSalary } from "@/lib/world/filter-copy";
import { countryName, visaHubPath } from "@/lib/world/visa-copy";
import { worldVisaCountries } from "@/lib/world/queries";
import { COUNTRY_FACETS } from "@/lib/job-facets";
import { getCountryCollection } from "@/lib/facet-collections";
import { geoHubCopy, modeList } from "@/lib/world/geo-hub-copy";
import { countryHub, getWorldGeoHubsOn, relatedCountryCodes, snapshotCityCounts, snapshotCountryCounts } from "@/lib/world/geo-hubs";
import { COUNTRIES_INDEX, countryFromHubSlug, countryHubPath, geoHubIndexable, GEO_HUB_INDEXED, worldCityHubPath } from "@/lib/world/geo-hub-paths";

// Built on first request, then kept 10 minutes (ISR).
export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; country: string }>;

async function load(slug: string) {
  const code = countryFromHubSlug(slug);
  if (!code || hiddenCountry(code) || !worldEnabled() || !(await getWorldGeoHubsOn())) return null;
  try {
    const hub = await countryHub(code);
    return hub && hub.jobs.length ? { code, hub } : null;
  } catch (e) {
    console.error("[world] country hub failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    markWorldDown(e);
    // Thrown, not 404: the cached page stays up while the database is away.
    throw e;
  }
}

const fmt = (n: number, locale: string) => n.toLocaleString(locale === "pt" ? "pt-PT" : locale);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, country } = await params;
  const data = await load(country).catch(() => null);
  if (!data) return { robots: { index: false } };
  const g = geoHubCopy(locale);
  const title = g.countryTitle(data.code, countryName(data.code, locale));
  const meta = g.countryMeta(fmt(data.hub.n, locale), data.code, modeList(locale, data.hub.modes));
  const path = countryHubPath(data.code).slice(1);
  // Indexed in EN/PT/ES only, like the Worldwide list (Pedro 2026-12-05), once it has GEO_HUB_MIN_ROLES roles.
  const index = GEO_HUB_INDEXED.includes(locale) && geoHubIndexable(data.hub.n);
  return {
    title,
    description: meta,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      // Self-canonical: not the ?country= list filter, not /jobs/country/{country} (AI-training projects, another intent).
      canonical: localizedPath(locale, path),
      languages: !index ? undefined : Object.fromEntries([...GEO_HUB_INDEXED.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]),
    },
    openGraph: { title, description: meta, url: localizedUrl(locale, path) },
  };
}

export default async function CountryHubPage({ params }: { params: Params }) {
  const { locale, country: slug } = await params;
  setRequestLocale(locale);
  const data = await load(slug);
  if (!data) notFound();
  const { code, hub } = data;
  const canonicalSlug = countryHubPath(code).split("/").pop()!;
  if (slug !== canonicalSlug) permanentRedirect(`${locale === "en" ? "" : `/${locale}`}${countryHubPath(code)}`);
  const g = geoHubCopy(locale);
  const name = countryName(code, locale);
  const title = g.countryTitle(code, name);
  const path = countryHubPath(code).slice(1);
  const visa = (await worldVisaCountries().catch(() => [])).some((v) => v.code === code);
  const citySums = await snapshotCityCounts();
  // Cross-link to the AI-training projects page of the same country (another intent, its own canonical).
  // Only when that page exists (it 404s without country-specific roles: QA B round 2 saw /jobs/country/kenya).
  const aiFacet = COUNTRY_FACETS.find((f) => f.iso === code);
  const ai = aiFacet && (await getCountryCollection(aiFacet.slug, locale).catch(() => null)) ? aiFacet : undefined;
  const cities = CITIES.filter((c) => c.country === code && (citySums[c.slug]?.n ?? 0) > 0);
  const card = (j: (typeof hub.jobs)[number]) => ({
    slug: j.slug,
    href: `${WORLD_LIST}/${j.slug}`,
    company: j.company, location: j.location, remote: j.workMode === "remote",
    salaryMin: null, salaryMax: null, salaryCurrency: "USD", salaryText: formatWorldSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, locale),
    title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false,
    badge: j.copies ? g.moreLocations(j.copies) : undefined,
  });
  const listHref = `${worldListPath(locale)}?country=${code}`;
  // A thin hub (few roles) points to the next places to look: the AI projects page, the visa hub, related countries.
  const thin = !geoHubIndexable(hub.n) || hub.jobs.length < 6;
  const related = thin ? relatedCountryCodes(code, await snapshotCountryCounts()) : [];
  const crumbs = breadcrumbJsonLd([
    { name: g.section, url: localizedUrl(locale, WORLD_LIST.slice(1)) },
    { name: g.countries, url: localizedUrl(locale, COUNTRIES_INDEX.slice(1)) },
    { name: title, url: localizedUrl(locale, path) },
  ]);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={WORLD_LIST} className="hover:text-text hover:underline">{g.section}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <Link href={COUNTRIES_INDEX} className="hover:text-text hover:underline">{g.countries}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{name}</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{title}</h1>
        <a href={listHref} className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-5 text-sm font-semibold text-white hover:opacity-90">{g.seeAll(fmt(hub.n, locale))} →</a>
      </div>
      {/* Three lines on phones so the roles start near the top; the whole answer from the small breakpoint up. */}
      <p className="mt-4 line-clamp-3 max-w-2xl rounded-2xl border border-surface-border bg-surface p-4 text-text sm:line-clamp-none sm:p-5">
        {g.countryAnswer(fmt(hub.n, locale), code, hub.checked ? formatDate(hub.checked, locale) : null, modeList(locale, hub.modes))}
      </p>
      {(visa || ai || cities.length > 0) && (
        <ul className="mt-6 flex flex-wrap gap-2 text-sm">
          {visa && <li><Link href={visaHubPath(code)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.visa(code)}</Link></li>}
          {ai && <li><Link href={`/jobs/country/${ai.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.ai(code)}</Link></li>}
          {cities.map((c) => (
            <li key={c.slug}><Link href={worldCityHubPath(c.slug)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{cityName(c, locale)}</Link></li>
          ))}
        </ul>
      )}
      <h2 className="mt-12 text-xl font-semibold text-text">{g.newest}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {hub.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
      </div>
      {hub.n > hub.jobs.length && (
        <p className="mt-8"><a href={listHref} className="font-semibold text-accent-strong hover:underline">{g.seeAll(fmt(hub.n, locale))} →</a></p>
      )}
      {thin && (ai || visa || related.length > 0) && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold text-text">{g.moreWays}</h2>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {ai && <li><Link href={`/jobs/country/${ai.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.ai(code)}</Link></li>}
            {visa && <li><Link href={visaHubPath(code)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.visa(code)}</Link></li>}
            {related.map((c) => <li key={c}><Link href={countryHubPath(c)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-text-muted hover:text-text">{g.countryTitle(c, countryName(c, locale))}</Link></li>)}
          </ul>
        </section>
      )}
    </Container>
  );
}
