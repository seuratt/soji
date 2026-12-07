import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { worldEnabled } from "@/lib/world/db";
import { WORLD_LIST } from "@/lib/world/copy";
import { countryName } from "@/lib/world/visa-copy";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";
import { getWorldGeoHubsOn, snapshotCountryCounts } from "@/lib/world/geo-hubs";
import { GEO_HUB_INDEXED, azGroups, COUNTRIES_INDEX, CITIES_INDEX, countryHubPath } from "@/lib/world/geo-hub-paths";

export const revalidate = 600;

const fmt = (n: number, locale: string) => n.toLocaleString(locale === "pt" ? "pt-PT" : locale);

type Params = Promise<{ locale: string }>;

/** A–Z of the Worldwide country hubs. Counts from the facets snapshot only. */
async function load() {
  if (!worldEnabled() || !(await getWorldGeoHubsOn())) return null;
  const counts = await snapshotCountryCounts();
  return counts.length ? counts : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const counts = await load();
  if (!counts) return { robots: { index: false } };
  const g = geoHubCopy(locale);
  const path = COUNTRIES_INDEX.slice(1);
  return {
    title: g.countriesTitle,
    description: g.countriesIntro,
    // Indexed in EN/PT/ES only, like the Worldwide list (Pedro 2026-12-05).
    robots: GEO_HUB_INDEXED.includes(locale) ? undefined : { index: false, follow: true },
    alternates: { canonical: localizedPath(locale, path), languages: !GEO_HUB_INDEXED.includes(locale) ? undefined : Object.fromEntries([...GEO_HUB_INDEXED.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]) },
    openGraph: { title: g.countriesTitle, description: g.countriesIntro, url: localizedUrl(locale, path) },
  };
}

export default async function CountriesIndexPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const counts = await load();
  if (!counts) notFound();
  const g = geoHubCopy(locale);
  const groups = azGroups(counts, (c) => countryName(c.code, locale), locale);
  const crumbs = breadcrumbJsonLd([
    { name: g.section, url: localizedUrl(locale, WORLD_LIST.slice(1)) },
    { name: g.countriesTitle, url: localizedUrl(locale, COUNTRIES_INDEX.slice(1)) },
  ]);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={WORLD_LIST} className="hover:text-text hover:underline">{g.section}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{g.countries}</span>
      </nav>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{g.countriesTitle}</h1>
      <p className="mt-4 max-w-2xl text-text-muted">{g.countriesIntro} <Link href={CITIES_INDEX} className="text-accent-strong hover:underline">{g.citiesTitle} →</Link></p>
      {/* The biggest hubs first, with their snapshot counts; hidden codes are not in the list at all (guard). */}
      <section aria-labelledby="az-top" className="mt-8">
        <h2 id="az-top" className="text-sm font-semibold uppercase tracking-wide text-text-muted">{g.topRow}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {[...counts].sort((a, b) => b.n - a.n).slice(0, 10).map((c) => (
            <li key={c.code}><Link href={countryHubPath(c.code)} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-sm text-text-muted hover:text-text">{countryName(c.code, locale)} <span className="ml-1.5 text-xs">{fmt(c.n, locale)}</span></Link></li>
          ))}
        </ul>
      </section>
      <nav aria-label="A–Z" className="mt-8 flex flex-wrap gap-1 text-sm">
        {groups.map(([letter]) => <a key={letter} href={`#az-${letter}`} className="inline-flex size-11 items-center justify-center rounded-md border border-line text-text-muted hover:text-text">{letter}</a>)}
      </nav>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
        {groups.map(([letter, list]) => (
          <section key={letter} id={`az-${letter}`}>
            <h2 className="text-lg font-semibold text-text">{letter}</h2>
            <ul className="mt-1">
              {list.map((c) => (
                <li key={c.code}>
                  <Link href={countryHubPath(c.code)} className="flex min-h-11 items-center justify-between gap-2 py-1 text-accent-strong hover:underline">
                    {countryName(c.code, locale)} <span className="text-xs text-text-muted">{fmt(c.n, locale)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Container>
  );
}
