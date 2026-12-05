import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { hubIndexable } from "@/lib/hub-intro";
import { hiddenCountry } from "@/lib/geo/guard";
import { markWorldDown, worldEnabled } from "@/lib/world/db";
import { worldVisaHub } from "@/lib/world/queries";
import { WORLD_LIST, worldCopy, worldListPath } from "@/lib/world/copy";
import { countryHubLink } from "@/lib/world/geo-hubs";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";
import { countryName, VISA_HUB_BASE, VISA_HUB_LOCALES, visaCopy, visaCountryFromSlug, visaCountrySlug, visaHubContent } from "@/lib/world/visa-copy";
import { TECH_LIST } from "@/lib/tech-jobs/paths";
import { formatWorldSalary } from "@/lib/world/filter-copy";
import { cityCopy } from "@/lib/tech-jobs/city-copy";

// Built on first request, then kept 10 minutes (ISR): a hub is a few queries on the world database, not one per visit.
export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; country: string }>;

/** The hub's data, or null when the country is unknown or has no role with a sponsorship offer. */
async function load(slug: string) {
  if (!worldEnabled()) return null;
  const code = visaCountryFromSlug(slug);
  // Codes that are mostly US states or regions read as countries (VA → "vatican-city") have no hub until the backfill.
  if (!code || hiddenCountry(code)) return null;
  try {
    const hub = await worldVisaHub(code);
    return hub.total && !hiddenCountry(code, hub.total, { visa: true }) ? { code, hub } : null;
  } catch (e) {
    console.error("[world] visa hub failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    markWorldDown(e);
    // Thrown, not 404: the cached page stays up while the database is away.
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, country } = await params;
  const data = await load(country).catch(() => null);
  if (!data) return { robots: { index: false } };
  const content = visaHubContent(locale, data.code, data.hub, worldCopy(locale).areas);
  const path = `${VISA_HUB_BASE.slice(1)}/${visaCountrySlug(data.code)}`;
  // Indexed in every live locale (all fully translated), only with at least MIN_JOBS_INDEXABLE roles (hubIndexable).
  const index = (VISA_HUB_LOCALES as readonly string[]).includes(locale) && hubIndexable(data.hub.total);
  return {
    title: content.title,
    description: content.meta,
    robots: index ? undefined : { index: false, follow: true },
    alternates: {
      canonical: localizedPath(locale, path),
      // A noindex hub carries no alternates (mixed signals otherwise; QA D4 F-8).
      languages: !index ? undefined : Object.fromEntries([...VISA_HUB_LOCALES.map((l) => [l, localizedPath(l, path)]), ["x-default", localizedPath("en", path)]]),
    },
    openGraph: { title: content.title, description: content.meta, url: localizedUrl(locale, path) },
  };
}

export default async function VisaHubPage({ params }: { params: Params }) {
  const { locale, country } = await params;
  setRequestLocale(locale);
  const data = await load(country);
  if (!data) notFound();
  const slug = visaCountrySlug(data.code);
  // One URL per country ("United-Kingdom" → "united-kingdom").
  if (slug !== country) permanentRedirect(`${locale === "en" ? "" : `/${locale}`}${VISA_HUB_BASE}/${slug}`);
  const { hub, code } = data;
  const w = worldCopy(locale);
  const v = visaCopy(locale);
  const modes = cityCopy(locale).modes;
  const content = visaHubContent(locale, code, hub, w.areas);
  const path = `${VISA_HUB_BASE.slice(1)}/${slug}`;
  const card = (j: (typeof hub.jobs)[number]) => ({
    slug: j.slug,
    href: j.techSlug ? `${TECH_LIST}/${j.techSlug}` : `${WORLD_LIST}/${j.slug}`,
    // Work-mode words from the city hub copy, which exists in all 7 languages.
    company: j.company, location: j.location || modes[j.workMode], remote: j.workMode === "remote",
    badge: `${j.workMode === "remote" ? "" : `${modes[j.workMode]} · `}${v.badge}`,
    salaryMin: null, salaryMax: null, salaryCurrency: "USD", salaryText: formatWorldSalary(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, locale), title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  const crumbs = breadcrumbJsonLd([
    { name: v.worldwide, url: localizedUrl(locale, WORLD_LIST.slice(1)) },
    { name: content.title, url: localizedUrl(locale, path) },
  ]);
  const all = `${worldListPath(locale)}?visa=yes&country=${code}`;
  // All roles of the country (Worldwide country hub), only while the hubs are on.
  const countryHub = await countryHubLink(code);
  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(crumbs) }} />
      <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
        <Link href={WORLD_LIST} className="hover:text-text hover:underline">{v.worldwide}</Link>
        <span aria-hidden className="mx-2 opacity-50">/</span>
        <span>{v.badge}</span>
      </nav>
      <h1 className="font-display mt-4 text-3xl font-semibold text-text sm:text-4xl">{content.title}</h1>
      <p className="mt-4 max-w-2xl rounded-2xl border border-surface-border bg-surface p-5 text-text">{content.answer}</p>
      {countryHub && (
        <p className="mt-6 text-sm"><Link href={countryHub} className="inline-block rounded-full border border-line px-3 py-1.5 text-text-muted hover:text-text">{geoHubCopy(locale).countryTitle(code, countryName(code, locale))}</Link></p>
      )}
      <h2 className="mt-12 text-xl font-semibold text-text">{v.listHeading} <span className="text-text-muted">({hub.total})</span></h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {hub.jobs.map((j) => <JobCard key={j.id} job={card(j)} />)}
      </div>
      {hub.total > hub.jobs.length && (
        <p className="mt-8"><a href={all} className="font-semibold text-accent-strong hover:underline">{v.seeAll(hub.total)} →</a></p>
      )}
      <section className="mt-14 max-w-2xl">
        <h2 className="text-xl font-semibold text-text">FAQ</h2>
        <dl className="mt-4 space-y-5">
          {content.faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-text">{f.q}</dt>
              <dd className="mt-1 text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Container>
  );
}
