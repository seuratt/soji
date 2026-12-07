import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { hubIndexable } from "@/lib/hub-intro";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { TECH_LIST } from "@/lib/tech-jobs/paths";
import { techCopy } from "@/lib/tech-jobs/copy";
import { LIVE_LOCALES } from "@/i18n/config";
import { CITY_HUB_BASE, CITY_MIN_ROLES, cityBySlug, cityHub, cityName } from "@/lib/tech-jobs/cities";
import { cityCopy, cityHubContent } from "@/lib/tech-jobs/city-copy";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { WORLD_LIST, worldListPath } from "@/lib/world/copy";
import { formatWorldSalary } from "@/lib/world/filter-copy";
import { cityHubLink } from "@/lib/world/geo-hubs";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";

// Built on first request, then kept 10 minutes (ISR).
export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; city: string }>;

async function load(slug: string) {
  // Any letter case finds the city; the page then redirects to the lower-case slug (QA D4 F-9, like the visa hubs).
  const city = cityBySlug(slug.toLowerCase());
  if (!city || !worldEnabled() || !(await getTechSettings()).publicOn) return null;
  try {
    const hub = await cityHub(city.slug);
    return hub.total ? { city, hub } : null;
  } catch (e) {
    console.error("[tech] city hub failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    markWorldDown(e);
    // Thrown, not 404: the cached page stays up while the database is away.
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, city } = await params;
  const data = await load(city).catch(() => null);
  if (!data) return { robots: { index: false } };
  const content = cityHubContent(locale, cityName(data.city, locale), data.hub, techCopy(locale).areas);
  const path = `${CITY_HUB_BASE.slice(1)}/${data.city.slug}`;
  // Indexed in every live locale (fully translated) once the city has CITY_MIN_ROLES roles (spec: 10+; hubIndexable is 3+).
  const index = (LIVE_LOCALES as readonly string[]).includes(locale) && data.hub.total >= CITY_MIN_ROLES && hubIndexable(data.hub.total);
  return {
    title: content.title,
    description: content.meta,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      canonical: localizedPath(locale, path),
      // A noindex hub carries no alternates (QA D4 F-8).
      languages: !index ? undefined : Object.fromEntries([...LIVE_LOCALES.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]),
    },
    openGraph: { title: content.title, description: content.meta, url: localizedUrl(locale, path) },
  };
}

export default async function CityHubPage({ params }: { params: Params }) {
  const { locale, city: slug } = await params;
  setRequestLocale(locale);
  const data = await load(slug);
  if (!data) notFound();
  const { city, hub } = data;
  if (slug !== city.slug) permanentRedirect(`${locale === "en" ? "" : `/${locale}`}${CITY_HUB_BASE}/${city.slug}`);
  const t = techCopy(locale);
  const c = cityCopy(locale);
  const name = cityName(city, locale);
  const content = cityHubContent(locale, name, hub, t.areas);
  const path = `${CITY_HUB_BASE.slice(1)}/${city.slug}`;
  const card = (j: (typeof hub.jobs)[number]) => ({
    slug: j.slug,
    // Remote roles keep their page in Tech & Startups; hybrid and on-site ones in Worldwide.
    href: j.techSlug ? `${TECH_LIST}/${j.techSlug}` : `${WORLD_LIST}/${j.slug}`,
    company: j.company, location: j.location, remote: j.workMode === "remote",
    badge: j.workMode === "remote" ? undefined : c.modes[j.workMode],
    salaryMin: null, salaryMax: null, salaryCurrency: "USD", salaryText: formatWorldSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, locale),
    title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false,
  });
  // Every role of the city (Worldwide city hub), only while the hubs are on.
  const worldHub = await cityHubLink(city.slug);
  const crumbs = breadcrumbJsonLd([
    { name: t.badge, url: localizedUrl(locale, TECH_LIST.slice(1)) },
    { name: content.title, url: localizedUrl(locale, path) },
  ]);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={TECH_LIST} className="hover:text-text hover:underline">{t.badge}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{name}</span>
      </nav>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{content.title}</h1>
      <p className="mt-4 max-w-2xl rounded-2xl border border-surface-border bg-surface p-5 text-text">{content.answer}</p>
      {worldHub && (
        <p className="mt-6 text-sm"><Link href={worldHub} className="inline-block rounded-full border border-line px-3 py-1.5 text-text-muted hover:text-text">{geoHubCopy(locale).cityTitle(name)}</Link></p>
      )}
      <h2 className="mt-12 text-xl font-semibold text-text">{c.listHeading} <span className="text-text-muted">({hub.total})</span></h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {hub.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
      </div>
      {hub.total > hub.jobs.length && (
        <p className="mt-8"><a href={`${worldListPath(locale)}?loc=${encodeURIComponent(city.match[0])}`} className="font-semibold text-accent-strong hover:underline">{c.seeAll} →</a></p>
      )}
    </Container>
  );
}
