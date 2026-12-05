import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { cityName } from "@/lib/tech-jobs/cities";
import { worldEnabled } from "@/lib/world/db";
import { WORLD_LIST } from "@/lib/world/copy";
import { countryName } from "@/lib/world/visa-copy";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";
import { getWorldGeoHubsOn, snapshotCityCounts } from "@/lib/world/geo-hubs";
import { GEO_HUB_INDEXED, azGroups, CITIES_INDEX, COUNTRIES_INDEX, hubCities, worldCityHubPath } from "@/lib/world/geo-hub-paths";

export const revalidate = 600;

type Params = Promise<{ locale: string }>;

/** A–Z of the Worldwide city hubs. Counts from the worldCities snapshot only. */
async function load() {
  if (!worldEnabled() || !(await getWorldGeoHubsOn())) return null;
  const cities = hubCities(await snapshotCityCounts());
  return cities.length ? cities : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const cities = await load();
  if (!cities) return { robots: { index: false } };
  const g = geoHubCopy(locale);
  const path = CITIES_INDEX.slice(1);
  return {
    title: g.citiesTitle,
    description: g.citiesIntro,
    // Indexed in EN/PT/ES only, like the Worldwide list (Pedro 2026-12-05).
    robots: GEO_HUB_INDEXED.includes(locale) ? undefined : { index: false, follow: true },
    alternates: { canonical: localizedPath(locale, path), languages: !GEO_HUB_INDEXED.includes(locale) ? undefined : Object.fromEntries([...GEO_HUB_INDEXED.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]) },
    openGraph: { title: g.citiesTitle, description: g.citiesIntro, url: localizedUrl(locale, path) },
  };
}

export default async function CitiesIndexPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const cities = await load();
  if (!cities) notFound();
  const g = geoHubCopy(locale);
  const groups = azGroups(cities, (x) => cityName(x.city, locale), locale);
  const crumbs = breadcrumbJsonLd([
    { name: g.section, url: localizedUrl(locale, WORLD_LIST.slice(1)) },
    { name: g.citiesTitle, url: localizedUrl(locale, CITIES_INDEX.slice(1)) },
  ]);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={WORLD_LIST} className="hover:text-text hover:underline">{g.section}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{g.cities}</span>
      </nav>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{g.citiesTitle}</h1>
      <p className="mt-4 max-w-2xl text-text-muted">{g.citiesIntro} <Link href={COUNTRIES_INDEX} className="text-accent-strong hover:underline">{g.countriesTitle} →</Link></p>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map(([letter, list]) => (
          <section key={letter} id={`az-${letter}`}>
            <h2 className="text-lg font-semibold text-text">{letter}</h2>
            <ul className="mt-2 space-y-1.5">
              {list.map((x) => (
                <li key={x.city.slug}>
                  <Link href={worldCityHubPath(x.city.slug)} className="text-accent-strong hover:underline">{cityName(x.city, locale)}</Link>
                  <span className="text-text-muted"> · {countryName(x.city.country, locale)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Container>
  );
}
