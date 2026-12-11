import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ProHomeBand } from "@/components/pro/pro-promo";
import { AcademyPromo } from "@/components/academy/academy-promo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { ArticleCard } from "@/components/article-card";
import { Reveal } from "@/components/reveal";
import { CvPromo } from "@/components/cv-promo";
import { AlertCapture } from "@/components/alert-capture";
import { HowItWorksCarousel } from "@/components/how-it-works-carousel";
import { HeroOrbit } from "@/components/hero-orbit";
import { UniverseTagline } from "@/components/universe-tagline";
import { OrbitRings } from "@/components/orbit-rings";
import { CompanyLogo } from "@/components/company-logo";
import { Link } from "@/i18n/navigation";
import { getActiveJobs, getJobStats } from "@/lib/jobs";
import { pickShowcase } from "@/lib/showcase";
import { updatedStamp } from "@/lib/site-numbers";
import { numbersCopy } from "@/lib/site-numbers-copy";
import { getSiteNumbers } from "@/lib/site-numbers";
import { roughFigure } from "@/lib/pro/site-stats";
import { SiteNumbersDoors } from "@/components/site-numbers-doors";
import { getCollections } from "@/lib/job-collections";
import { pick } from "@/lib/job-taxonomy";
import { getPublishedArticles } from "@/lib/articles";
import { jsonLdString, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

// Cached for 5 minutes; publishing/archiving content purges it immediately.
export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo" });
  const social = socialImages();
  // The meta description carries the AI roles of the daily summary (the "AI jobs" door, site-numbers.ts); never "0 open roles"
  // (QA D1 F-7): with no count (an import in progress or a database hiccup during an ISR render) the sentence without a number is used.
  const count = await getSiteNumbers().then((n) => n?.ai ?? 0).catch(() => 0);
  const description = count > 0 ? t("homeDescription", { count }) : t("homeDescriptionNoCount");
  return {
    title: { absolute: t("homeTitle") },
    description,
    alternates: pageAlternates(locale),
    openGraph: { url: localizedUrl(locale), title: t("homeTitle"), description, ...social.openGraph },
    twitter: { title: t("homeTitle"), description, ...social.twitter },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // Bot probes (/wp-login.php, /favicon.png) land here as a "locale": the layout's notFound() runs in parallel, so the page must
  // stop too, or Intl throws on the bad locale and the probe gets a 500 instead of a 404 (seen 2026-12-11).
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("home");
  const mock = t.raw("mock") as Mock;
  // One read of the open AI roles: the showcase and the "recent roles" card of How it works (real, newest first).
  const active = await getActiveJobs(locale);
  const jobs = pickShowcase(active.filter((j) => j.remote), locale, 6);
  const recent = [...active].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4);
  // The newest guides (09/12: the "legit/scam first" order kept posts of 9 Nov here while /blog had 7 Dec ones).
  const articles = (await getPublishedArticles(locale)).slice(0, 3);
  const { categories } = await getCollections(locale);
  const shortcuts = [...categories]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(({ category }) => ({ href: `/jobs/category/${category.slug}`, label: pick(category.name, locale) }));
  const stats = await getJobStats();
  // Onda 2: one daily summary for every count on the site (site-numbers.ts); the hero shows its grand total.
  const numbers = await getSiteNumbers().catch(() => null);
  const totalFigure = numbers ? roughFigure(numbers.total, locale) : null;
  const tf = await getTranslations("homeFaq");
  // Onda 2: "What is SOJI?" ends with the grand total of the daily summary (the same figure and time as the hero).
  const nc = numbersCopy(locale);
  const faq = (tf.raw("items") as { q: string; a: string }[]).map((f, i) =>
    i === 0 && numbers && totalFigure ? { ...f, a: `${f.a} ${nc.faqTotal.replace("{n}", totalFigure).replace("{date}", updatedStamp(numbers.at))}` } : f,
  );

  const siteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: locale,
    description: t("subtitle"),
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}${locale === "en" ? "" : `/${locale}`}/jobs/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(siteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd) }}
      />
      <HeroOrbit
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
        searchAction={`/${locale === "en" ? "" : locale + "/"}jobs`}
        searchPlaceholder={t("searchPlaceholder")}
        searchButton={t("searchButton")}
        stats={[
          // Onda 2 (Pedro 09/12): the daily summary's total and its three offers; no company count, no median.
          ...(numbers && totalFigure
            ? [
                { value: totalFigure, label: nc.totalLabel },
                ...(
                  [
                    [numbers.ai, nc.doors.ai.name],
                    [numbers.tech, nc.doors.tech.name],
                    [numbers.world, nc.doors.world.name],
                  ] as const
                )
                  .map(([n, label]) => ({ value: n ? roughFigure(n, locale) : null, label }))
                  .filter((x): x is { value: string; label: string } => !!x.value),
              ]
            : [{ value: String(stats.activeJobs) + "+", label: t("statsJobs") }]),
        ]}
        statsNote={numbers && totalFigure ? nc.updated.replace("{date}", updatedStamp(numbers.at)) : undefined}
        shortcuts={shortcuts}
        words={t.raw("orbitWords") as string[]}
        exitTitle={t("orbitExitTitle")}
      />

      <SiteNumbersDoors numbers={numbers} locale={locale} />

      <ProHomeBand locale={locale} />

      {/* Featured jobs */}
      <section className="py-20 sm:py-24">
        <Container>
          <Reveal>
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-semibold text-text sm:text-3xl">
                  {t("featuredTitle")}
                </h2>
                <p className="mt-2 text-text-muted">{t("featuredSubtitle")}</p>
              </div>
              <Link
                href="/jobs"
                className="shrink-0 text-sm font-semibold text-accent-strong hover:underline"
              >
                {t("viewAll")} →
              </Link>
            </div>
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job, i) => (
              <Reveal key={job.id} delay={(i % 3) * 80}>
                <JobCard
                  job={{
                    slug: job.slug,
                    company: job.company,
                    location: job.location,
                    remote: job.remote,
                    contractType: job.contractType,
                    salaryMin: job.salaryMin,
                    salaryMax: job.salaryMax,
                    salaryCurrency: job.salaryCurrency,
                    featured: job.featured,
                    title: job.translation?.title ?? "",
                    summary: job.translation?.summary ?? "",
                  }}
                />
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* Free CV check */}
      <section className="py-6 sm:py-10">
        <Container>
          <Reveal>
            <CvPromo variant="home" locale={locale} />
          </Reveal>
        </Container>
      </section>

      {/* SOJI Academy (only while it is open to the public) */}
      <section className="py-2 sm:py-4">
        <Container>
          <AcademyPromo variant="home" locale={locale} src="home" />
        </Container>
      </section>

      {/* How it works */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-2xl px-5 text-center sm:px-6 lg:px-8">
          <Reveal>
            <div>
              <h2 className="font-display text-2xl font-semibold text-text sm:text-3xl">
                {t("howTitle")}
              </h2>
              <p className="mt-2 text-text-muted">{t("howSubtitle")}</p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={100}>
          <div className="mx-auto mt-14 max-w-6xl pl-5 sm:pl-6 lg:pl-8">
            <HowItWorksCarousel
              slides={[
                { title: t("how1Title"), body: t("how1Body"), visual: <TrackVisual mock={mock} rows={recent.map((j) => ({ co: j.company, role: j.translation?.title ?? j.enTitle }))} /> },
                { title: t("how2Title"), body: t("how2Body"), visual: <FilterVisual mock={mock} /> },
                { title: t("how3Title"), body: t("how3Body"), visual: <ApplyVisual mock={mock} /> },
              ]}
            />
          </div>
        </Reveal>
      </section>

      {/* Universe tagline */}
      <section className="py-10 sm:py-14">
        <Container>
          <Reveal>
            <UniverseTagline text={t("universeTagline")} />
          </Reveal>
        </Container>
      </section>

      {/* Guides */}
      {articles.length > 0 && (
        <section className="py-20 sm:py-24">
          <Container>
            <Reveal>
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-text sm:text-3xl">
                    {t("guidesTitle")}
                  </h2>
                  <p className="mt-2 text-text-muted">{t("guidesSubtitle")}</p>
                </div>
                <Link
                  href="/blog"
                  className="shrink-0 text-sm font-semibold text-accent-strong hover:underline"
                >
                  {t("viewAllGuides")} →
                </Link>
              </div>
            </Reveal>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((article, i) => (
                <Reveal key={article.id} delay={(i % 3) * 80}>
                  <ArticleCard
                    slug={article.slug}
                    title={article.translation?.title ?? ""}
                    excerpt={article.translation?.excerpt ?? ""}
                    publishedAt={article.publishedAt}
                    locale={locale}
                  />
                </Reveal>
              ))}
            </div>
            <div className="mx-auto mt-12 max-w-3xl">
              <AlertCapture context="leadmagnet" source="home" locale={locale} />
            </div>
          </Container>
        </section>
      )}

      {/* CTA */}
      <section className="py-16 sm:py-20">
        <Container>
          <Reveal>
            <div className="flex flex-col items-center gap-10 sm:flex-row sm:justify-between sm:gap-8">
              <div className="text-center sm:text-left">
                <h2 className="font-display text-2xl font-semibold text-text sm:text-3xl">
                  {t("ctaTitle")}
                </h2>
                <p className="mt-3 max-w-md text-text-muted">{t("ctaSubtitle")}</p>
                <Link
                  href="/jobs"
                  className="mt-6 inline-flex rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90"
                >
                  {t("ctaButton")}
                </Link>
              </div>
              <OrbitRings />
            </div>
          </Reveal>
        </Container>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 sm:py-20">
        <Container>
          <Reveal>
            <div className="mx-auto max-w-3xl">
              <h2 className="font-display text-2xl font-semibold text-text sm:text-3xl">{tf("title")}</h2>
              <p className="mt-2 text-text-muted">{tf("subtitle")}</p>
              <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white/[0.02]">
                {faq.map((f) => (
                  <details key={f.q} className="group px-5 py-4 sm:px-6">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-text [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <span aria-hidden="true" className="shrink-0 text-text-muted transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-3 leading-relaxed text-text-muted">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}

function ChromeHeader() {
  return (
    <div className="step-visual-chrome">
      <span className="step-visual-dot" />
      <span className="step-visual-dot" />
      <span className="step-visual-dot" />
    </div>
  );
}

type Mock = {
  liveFeed: string;
  roles: string[];
  checks: string[];
  chips: string[];
  featured: string;
  cardTitle: string;
  cardMeta: string;
  applyNow: string;
};

/** "Recent roles": the newest open AI roles (real, from the page's own read); the sample titles only if there are none. */
function TrackVisual({ mock, rows: real }: { mock: Mock; rows: { co: string; role: string }[] }) {
  const rows = real.length
    ? real
    : [
        { co: "Mercor", role: mock.roles[0] },
        { co: "Micro1", role: mock.roles[1] },
        { co: "Mercor", role: mock.roles[2] },
        { co: "Micro1", role: mock.roles[3] },
      ];
  return (
    <div className="step-visual aspect-[4/3]">
      <ChromeHeader />
      <div className="flex items-center gap-1.5 px-4 pt-4 text-[11px] font-medium text-text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 live-dot" />
        {mock.liveFeed}
      </div>
      <div className="mt-3 space-y-3 px-4 pb-4">
        {rows.map((r, i) => (
          <div
            key={`${i}-${r.role}`}
            className={`feed-row feed-row--${i + 1} flex items-center gap-3 rounded-lg border border-surface-border bg-white/[0.02] px-3 py-2`}
          >
            <CompanyLogo company={r.co} className="h-6 w-6 text-[9px]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-text">{r.role}</p>
              <p className="text-[10px] text-text-muted">{r.co}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FilterVisual({ mock }: { mock: Mock }) {
  const checks = mock.checks;
  return (
    <div className="step-visual aspect-[4/3] p-4">
      <div className="space-y-2.5">
        {checks.map((label, i) => (
          <div
            key={label}
            className={`check-row check-row--${i + 1} flex items-center gap-3 rounded-lg border border-surface-border bg-white/[0.02] px-3 py-2.5`}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0">
              <circle cx="8" cy="8" r="7" stroke="var(--color-accent)" strokeWidth="1.3" />
              <path
                d="M4.8 8.2l2 2 4.4-4.6"
                stroke="var(--color-accent)"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="check-mark"
              />
            </svg>
            <span className="text-xs font-medium text-text">{label}</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {mock.chips.map((chip, i) => (
          <span
            key={chip}
            className={`mock-chip mock-chip--${i + 1} rounded-full border px-2.5 py-1 text-[10px] font-medium`}
          >
            {chip}
          </span>
        ))}
      </div>
    </div>
  );
}

function ApplyVisual({ mock }: { mock: Mock }) {
  return (
    <div className="step-visual relative aspect-[4/3] overflow-hidden">
      <ChromeHeader />
      <div className="p-4">
        <div className="rounded-lg border border-surface-border bg-white/[0.02] p-3">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
              Mercor
            </span>
            <span className="text-[10px] font-semibold text-accent-strong">{mock.featured}</span>
          </div>
          <p className="mt-2 text-xs font-semibold text-text">{mock.cardTitle}</p>
          <p className="mt-1 text-[10px] text-text-muted">{mock.cardMeta}</p>
          <div className="relative mt-3">
            <div className="apply-btn-flash rounded-full px-3 py-2 text-center text-[11px] font-semibold text-white">
              {mock.applyNow} →
            </div>
            <span className="click-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-white/60" />
          </div>
        </div>
      </div>
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        className="cursor-move pointer-events-none absolute left-10 top-16 drop-shadow"
      >
        <path
          d="M3 2l13 6-5.5 1.5L9 15z"
          fill="white"
          stroke="var(--color-ink)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
