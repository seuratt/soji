import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { UpdatedLine } from "@/components/updated-line";
import { AlertCapture } from "@/components/alert-capture";
import { Link } from "@/i18n/navigation";
import { getSlimActiveJobs } from "@/lib/jobs";
import { toCardData } from "@/lib/job-collections";
import { APPLY_COUNTRIES, CAN_APPLY_BASE, canApplyData, canApplyPath, getApplyCountry } from "@/lib/can-i-apply";
import { applyFacts, canApplyCopy, countryLabel } from "@/lib/can-i-apply-copy";
import { breadcrumbJsonLd, indexAlternates, jsonLdString, localizedUrl } from "@/lib/seo";
import { toolsCopy } from "@/lib/tools/copy";

// Same cache as the pay pages: the numbers move only when roles are published or closed.
export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; country: string }> };

async function load(slug: string, locale: string) {
  const c = getApplyCountry(slug);
  if (!c) return null;
  const data = canApplyData(await getSlimActiveJobs(locale), c.iso);
  return data.open ? { c, data } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, country } = await params;
  const got = await load(country, locale);
  if (!got) return { robots: { index: false } };
  const t = canApplyCopy(locale);
  const f = applyFacts(got.data, got.c.iso, locale);
  return {
    title: t.title(f.from),
    description: t.meta(f),
    alternates: indexAlternates(locale, canApplyPath(got.c.slug).slice(1), got.data.indexable),
    // Same rule as every hub: fewer than MIN_JOBS_INDEXABLE open roles keeps the page out of the index.
    robots: got.data.indexable ? undefined : { index: false, follow: true },
  };
}

export default async function CanApplyCountryPage({ params }: Props) {
  const { locale, country } = await params;
  setRequestLocale(locale);
  const got = await load(country, locale);
  if (!got) notFound();
  const { c, data } = got;
  const t = canApplyCopy(locale);
  const f = applyFacts(data, c.iso, locale);
  const url = localizedUrl(locale, canApplyPath(c.slug).slice(1));
  const faq = t.faq(f);
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: toolsCopy(locale).hub.eyebrow, url: localizedUrl(locale, "tools") },
      { name: t.eyebrow, url: localizedUrl(locale, CAN_APPLY_BASE.slice(1)) },
      { name: f.name, url },
    ]),
    // The FAQ answers carry the page's live numbers, the same strings as the visible list below.
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) },
  ];
  const stats = [
    { label: t.statOpen, value: String(data.open) },
    { label: t.statWorldwide, value: String(data.worldwide) },
    { label: t.statPlatforms, value: String(data.platforms.length) },
    ...(f.median ? [{ label: t.statMedian, value: `${f.median}/h` }] : []),
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-4xl">
        <Link href={CAN_APPLY_BASE} className="text-sm font-semibold text-accent-strong hover:underline">{t.eyebrow}</Link>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{t.title(f.from)}</h1>
        <UpdatedLine locale={locale} date={data.lastUpdated} />
        <p className="mt-4 max-w-3xl rounded-2xl border border-surface-border bg-surface p-5 text-text">{t.answer(f)}</p>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-paper-soft p-4">
              <dt className="text-xs leading-snug text-text-muted">{s.label}</dt>
              <dd className="font-display mt-1.5 whitespace-nowrap text-xl font-semibold tabular-nums text-text">{s.value}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{t.platformsTitle(f.from)}</h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {data.platforms.map((p) => (
              <li key={p.name} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                <span className="text-text">{p.name}</span>
                <span className="tabular-nums text-text-muted">{p.n}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{t.payTitle}</h2>
          <p className="mt-3 text-text-muted">{f.median ? t.payLine(f) : t.payNone}</p>
          {data.payPage && <p className="mt-2"><Link href={data.payPage} className="font-semibold text-accent-strong hover:underline">{t.payLink} →</Link></p>}
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{t.rolesTitle(f.from)}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {data.roles.map((j) => <JobCard key={j.id} job={toCardData(j)} />)}
          </div>
          {data.open > data.roles.length && <p className="mt-6"><Link href="/jobs" className="font-semibold text-accent-strong hover:underline">{t.seeAllRoles} →</Link></p>}
        </section>

        <section className="mt-12" aria-label={t.ctaTitle(f.name)}>
          <h2 className="font-display text-2xl font-semibold text-text">{t.ctaTitle(f.name)}</h2>
          <div className="mt-4"><AlertCapture context="country" source={`can-i-apply:${c.slug}`} prefill={{ country: c.iso }} vars={{ country: f.name }} locale={locale} /></div>
          <p className="mt-4"><Link href={`/pro?src=can-i-apply-${c.slug}`} className="font-semibold text-accent-strong hover:underline">{t.ctaPro(f.name)} →</Link></p>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold text-text">{t.faqTitle}</h2>
          <dl className="mt-4 space-y-5">
            {faq.map((x) => (
              <div key={x.q}>
                <dt className="font-semibold text-text">{x.q}</dt>
                <dd className="mt-1 text-text-muted">{x.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-14">
          <h2 className="text-sm font-semibold text-text">{t.otherCountries}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {APPLY_COUNTRIES.filter((x) => x.slug !== c.slug).map((x) => (
              <li key={x.slug}>
                <Link href={canApplyPath(x.slug)} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">{countryLabel(x.iso, locale)}</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Container>
  );
}
