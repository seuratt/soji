import type { Metadata } from "next";
import { ProCta } from "@/components/pro/pro-promo";
import { AcademyPromo } from "@/components/academy/academy-promo";
import { notFound, permanentRedirect } from "next/navigation";
import { mergedInto } from "@/lib/article-merges";
import { compareForArticle } from "@/lib/compare";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { AlertCapture } from "@/components/alert-capture";
import { ArticleSignupBar } from "@/components/article-signup-bar";
import { CvCta } from "@/components/cv-cta";
import { PartnerBox } from "@/components/partner-box";
import { partnerBoxFor } from "@/lib/partners";
import { getCvSettings } from "@/lib/cv/settings";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { getArticleBySlug } from "@/lib/articles";
import { jsonLdString, localizedPath, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";
import { extractFaq, hubForGuide } from "@/lib/guides";
import { getCategory, pick } from "@/lib/job-taxonomy";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getActiveJobs } from "@/lib/jobs";
import { ArticleCard } from "@/components/article-card";
import { getPublishedArticles } from "@/lib/articles";
import { getPayIndex, platformOf, usd } from "@/lib/pay-index";
import { REVIEW_SLUG, platformForSlug } from "@/lib/platforms";
import { vsCopy, vsFacts, vsPlatformsOf } from "@/lib/vs-facts";
import { describeLocation } from "@/lib/location";
import { pickShowcase } from "@/lib/showcase";
import { clusterOf } from "@/lib/blog-clusters";
import { estimateReadMinutes, extractHeadings, splitBeforeH2 } from "@/lib/content";
import { LiveFacts } from "@/components/live-facts";
import { articleUnderTest, factColumns, factPlatformsFor } from "@/lib/platform-article-facts";
import { AUTHOR, AUTHOR_PATH, authorPerson } from "@/lib/authors";
import { AuthorAvatar } from "@/components/author-avatar";
import { formatDate } from "@/lib/utils";
import { articleHubBanner } from "@/lib/article-hubs";
import { englishTitle } from "@/lib/job-collections";
import { pickLoc } from "@/lib/job-roles";

// Cached for 5 minutes; publishing/archiving content purges it immediately.
export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = await getArticleBySlug(slug, locale);
  if (!article) return {};
  const social = socialImages(article.translation?.title, "Guide");
  return {
    title: article.translation?.title,
    description: article.translation?.excerpt,
    alternates: pageAlternates(locale, `blog/${slug}`),
    openGraph: {
      type: "article",
      title: article.translation?.title,
      description: article.translation?.excerpt,
      url: localizedUrl(locale, `blog/${slug}`),
      publishedTime: article.publishedAt.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      ...social.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: article.translation?.title,
      description: article.translation?.excerpt,
      ...social.twitter,
    },
  };
}


const AUTHOR_NAME = "SOJI Research";

/** Articles that rank for "is X legit / pay / scam" questions: the visitors most likely to want pay alerts. */
const CAPTURE_SLUG = /(legit|confiable|scam|golpe|avis|recensioni|pay)/;

/** Country guess from the reader's language only where it is clear (no forced inference otherwise). */
function audienceCountry(locale: string): { slug: string; iso: string } | null {
  if (locale === "pt") return { slug: "brazil", iso: "BR" };
  if (locale === "hi") return { slug: "india", iso: "IN" };
  return null;
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  // Merged duplicate (traffic plan P4): 301 to the article that absorbed it, in the same language.
  const target = mergedInto(slug);
  if (target) permanentRedirect(localizedPath(locale, `blog/${target}`));
  // "X vs Y" article that now lives on its comparison page, which shows its text as a section (SEO-20): 308 there.
  const compare = compareForArticle(slug);
  if (compare) permanentRedirect(localizedPath(locale, `compare/${compare}`));

  const article = await getArticleBySlug(slug, locale);
  if (!article || !article.published) notFound();

  const t = await getTranslations("blog");
  const content = article.translation?.content ?? "";
  const headings = extractHeadings(content);
  const minutes = estimateReadMinutes(content);
  const allJobs = await getActiveJobs(locale);
  const platform = platformForSlug(slug);
  const cvEnabled = (await getCvSettings()).enabled;
  const review = REVIEW_SLUG.test(slug);
  const partnerBox = partnerBoxFor(slug, locale);

  // Live data block (SEO wave 2): Micro1/Mercor articles, placed after the introduction (before the first "## " heading).
  const factPlatforms = factPlatformsFor(slug);
  const [introMd, bodyMd] = factPlatforms.length ? splitBeforeH2(content, 1) : ["", content];
  const [articleIntro, articleBody] = bodyMd ? [introMd, bodyMd] : ["", introMd]; // no "## " heading: block goes first

  const capture = CAPTURE_SLUG.test(slug);
  // A signup block sits before the article's second "## " heading (articleBody still holds every heading).
  const [midBefore, midAfter] = capture ? splitBeforeH2(articleBody, 2) : [articleBody, ""];
  const audience = audienceCountry(locale);
  const audienceName = audience ? new Intl.DisplayNames([locale], { type: "region" }).of(audience.iso) : undefined;

  // List-intent articles (S1): "N open now" block linking to the matching hub, only when at least one role is open.
  const hubBanner = articleHubBanner(slug, allJobs.map((j) => ({ englishTitle: englishTitle(j) })));

  const faq = extractFaq(content);
  const hub = hubForGuide(slug);
  const hubName = hub
    ? hub.kind === "category"
      ? (() => {
          const c = getCategory(hub.slug);
          return c ? pick(c.name, locale) : null;
        })()
      : hub.slug === "mercor"
        ? "Mercor"
        : "Micro1"
    : null;
  const hubHref = hub ? `/jobs/${hub.kind}/${hub.slug}` : null;

  // Related roles follow the article's platform, then its field; defense roles only for defense articles.
  const defenseGuide = hub?.kind === "category" && hub.slug === "defense-public-safety";
  const allowed = allJobs.filter((j) => defenseGuide || !j.categories.includes("defense-public-safety"));
  const pool = platform?.company
    ? allowed.filter((j) => platformOf(j.company) === platform.company)
    : hub?.kind === "category"
      ? allowed.filter((j) => j.categories.includes(hub.slug))
      : [];
  const relatedJobs = pickShowcase(pool, locale, 3);
  if (relatedJobs.length < 3) {
    relatedJobs.push(...pickShowcase(allowed.filter((j) => !relatedJobs.includes(j)), locale, 3 - relatedJobs.length));
  }

  // Facts box for platform reviews: only numbers that come from the site's own data.
  const vsPlatforms = vsPlatformsOf(slug);
  const payIndex = (platform && review) || vsPlatforms.some((p) => p.company) || factPlatforms.length ? await getPayIndex(locale) : null;
  const factCols = factPlatforms.length && payIndex ? factColumns(factPlatforms, allJobs, payIndex, locale) : [];
  // "X vs Y" articles (traffic plan P4): live numbers from SOJI's own listings, for the platforms SOJI lists.
  const vsRows = !factCols.length && vsPlatforms.some((p) => p.company)
    ? vsFacts(vsPlatforms, allJobs.map((j) => ({ company: j.company, remote: j.remote, worldwide: describeLocation(j.location, j.remote, "en").worldwide })), payIndex)
    : [];
  const vc = vsCopy(locale);
  const payStat = platform?.company ? payIndex?.platforms.find((p) => p.name === platform.company)?.stat : undefined;
  const platformRoles = platform?.company ? allJobs.filter((j) => platformOf(j.company) === platform.company).length : 0;

  const ask =
    platform && review
      ? [
          {
            q: t("askQ1", { platform: platform.name }),
            a: payStat ? t("askA1", { platform: platform.name, median: usd(payStat.median), n: payStat.n }) : t("askA1none", { platform: platform.name }),
          },
          { q: t("askQ2", { platform: platform.name }), a: t("askA2", { count: platformRoles }) },
          { q: t("askQ3"), a: t("askA3", { date: formatDate(article.updatedAt, locale) }) },
        ]
      : [];

  const alternatives = platform && review
    ? (() => {
        const seen = new Set<string>([platform.id]);
        const out: Awaited<ReturnType<typeof getPublishedArticles>> = [];
        return getPublishedArticles(locale).then((all) => {
          for (const a of all) {
            if (!REVIEW_SLUG.test(a.slug)) continue;
            const other = platformForSlug(a.slug);
            if (!other || seen.has(other.id)) continue;
            seen.add(other.id);
            out.push(a);
            if (out.length === 3) break;
          }
          return out;
        });
      })()
    : Promise.resolve([]);
  const alternativeArticles = await alternatives;

  // Siblings in the same topic cluster (the hub link sits in the breadcrumb above the title).
  const cluster = clusterOf(slug);
  const siblings = alternativeArticles.length
    ? []
    : (await getPublishedArticles(locale)).filter((a) => a.slug !== slug && clusterOf(a.slug) === cluster).slice(0, 3);

  // Author and reviewer (SEO-17): Pedro Serra, except on articles in the running merge/control tests (unchanged until 24/12).
  const byAuthor = !articleUnderTest(slug);
  const ta = await getTranslations("author");
  // Trust article about one platform: link to its data page (open roles, pay, how it pays and screens), SEO-18/19.
  const tpp = await getTranslations("platformPage");
  const dataPage = platform && review && byAuthor ? { href: `/platforms/${platform.id}`, label: tpp("title", { name: platform.name }) } : null;
  const person = authorPerson(locale, ta("role"));
  const reviewedJsonLd = byAuthor
    ? {
        "@context": "https://schema.org",
        "@type": "WebPage",
        url: localizedUrl(locale, `blog/${slug}`),
        name: article.translation?.title,
        reviewedBy: person,
        lastReviewed: article.updatedAt.toISOString(),
      }
    : null;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.translation?.title,
    description: article.translation?.excerpt,
    inLanguage: locale,
    mainEntityOfPage: localizedUrl(locale, `blog/${slug}`),
    datePublished: article.publishedAt.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    image: socialImages(article.translation?.title, "Guide").openGraph.images[0].url,
    author: byAuthor ? person : { "@type": "Organization", name: AUTHOR_NAME, url: localizedUrl(locale, "about") + "#method" },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logos/soji-icon-512.png` },
    },
  };
  const faqJsonLd =
    faq.length + ask.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [...faq, ...ask.map((x) => ({ question: x.q, answer: x.a }))].map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  return (
    <Container className="py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString([articleJsonLd, ...(reviewedJsonLd ? [reviewedJsonLd] : []), ...(faqJsonLd ? [faqJsonLd] : [])]) }}
      />
      <nav className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-text-muted">
        <Link href="/blog" className="hover:text-text">
          ← {t("backToGuides")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/blog/category/${cluster}`} className="hover:text-text">
          {t(`clusters.${cluster}.name`)}
        </Link>
      </nav>

      <div className="mt-6 grid gap-12 lg:grid-cols-[1fr_240px]">
        <article>
          <span className="text-xs font-medium uppercase tracking-wide text-text-muted">
            {formatDate(article.publishedAt, locale)} · {t("updated")} {formatDate(article.updatedAt, locale)} · {minutes} {t("minRead")}
          </span>
          <h1 className="font-display mt-3 text-3xl font-semibold leading-tight text-text sm:text-4xl">
            {article.translation?.title}
          </h1>

          {byAuthor ? (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              <AuthorAvatar size={24} />
              <span>
                {ta("by")}{" "}
                <Link href={`/${AUTHOR_PATH}`} className="font-medium text-text hover:text-accent-strong">
                  {AUTHOR.name}
                </Link>{" "}
                · {ta("reviewed", { date: formatDate(article.updatedAt, locale) })}
              </span>
            </p>
          ) : (
            <p className="mt-3 text-xs text-text-muted">
              {t("byBefore")}{" "}
              <Link href="/about#method" className="font-medium text-text hover:text-accent-strong">
                {AUTHOR_NAME}
              </Link>{" "}
              · {t("updated")} {formatDate(article.updatedAt, locale)}
            </p>
          )}

          {dataPage && (
            <p className="mt-6 text-sm">
              <Link href={dataPage.href} className="font-semibold text-accent-strong hover:underline">{dataPage.label} →</Link>
            </p>
          )}

          {hubBanner && (
            <Link
              href={hubBanner.href}
              className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface p-5 hover:border-accent/50"
            >
              <span className="text-base font-semibold text-text">
                {t(hubBanner.messageKey, { name: pickLoc(hubBanner.role.name, locale), count: hubBanner.count })}
              </span>
              <span className="text-sm font-semibold text-accent-strong">{t("hubBannerCta")} →</span>
            </Link>
          )}

          {platform && review && !factCols.length && (
            <div className="mt-6 rounded-2xl border border-surface-border bg-surface p-5">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-text-muted">{t("factPays")}</p>
                  <p className="mt-1 text-lg font-semibold text-text">{payStat ? `${usd(payStat.median)}/h` : "n/d"}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{payStat ? t("factPaysSample", { n: payStat.n }) : t("factNoData")}</p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">{t("factRoles")}</p>
                  <p className="mt-1 text-lg font-semibold text-text">{platformRoles}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{t("factRolesNote")}</p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">{t("factChecked")}</p>
                  <p className="mt-1 text-lg font-semibold text-text">{formatDate(article.updatedAt, locale)}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                {hubHref && hubName && platformRoles > 0 && (
                  <Link href={hubHref} className="inline-flex rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                    {t("seeOpenRoles", { name: hubName })} →
                  </Link>
                )}
                <Link href="/pay-index" className="text-sm font-semibold text-accent-strong hover:underline">
                  {t("payIndexLink")} →
                </Link>
              </div>
            </div>
          )}

          {vsRows.length > 0 && (
            <section aria-labelledby="vs-live" className="mt-6 rounded-2xl border border-surface-border bg-surface p-5">
              <h2 id="vs-live" className="text-sm font-semibold text-text">{vc.title}</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {vsRows.map((r) => (
                  <div key={r.name} className="rounded-xl border border-line p-4">
                    <p className="font-semibold text-text">{r.name}</p>
                    {r.listed ? (
                      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                        <div><dt className="text-xs text-text-muted">{vc.roles}</dt><dd className="mt-0.5 font-semibold text-text">{r.roles}</dd></div>
                        <div><dt className="text-xs text-text-muted">{vc.worldwide}</dt><dd className="mt-0.5 font-semibold text-text">{r.worldwide}</dd></div>
                        <div><dt className="text-xs text-text-muted">{vc.median}</dt><dd className="mt-0.5 font-semibold text-text">{r.median !== null ? `${usd(r.median)}/h` : "n/d"}</dd></div>
                      </dl>
                    ) : (
                      <p className="mt-2 text-sm text-text-muted">{vc.notListed}</p>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-text-muted">{vc.note}</p>
            </section>
          )}

          {articleIntro && (
            <div className="prose-article mt-8">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]}>
                {articleIntro}
              </ReactMarkdown>
            </div>
          )}
          <LiveFacts locale={locale} columns={factCols} />
          <div className="prose-article mt-8">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]}>
              {midBefore}
            </ReactMarkdown>
          </div>
          {capture && midAfter && (
            <div className="max-w-[68ch]">
              <AlertCapture context="article" variant="inline" source={slug} locale={locale} prefill={{ country: audience?.slug }} vars={{ country: audienceName }} />
            </div>
          )}
          {midAfter && (
            <div className="prose-article">
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug]}>
                {midAfter}
              </ReactMarkdown>
            </div>
          )}
          {/* One product CTA per article (spec SOJI Pro promo §4): CV articles keep CV Review, every other article shows SOJI Pro. */}
          {cvEnabled && /(^|-)(cv|cvs|resume|resumes|curriculo|curriculum)(-|$)/.test(slug) ? (
            <div className="mt-12 max-w-[68ch]">
              <CvCta src={`article:${slug}`.slice(0, 80)} />
            </div>
          ) : (
            <div className="mt-12 max-w-[68ch]">
              <ProCta locale={locale} kind="blog" />
            </div>
          )}
          <div className="mt-8 max-w-[68ch]">
            <AcademyPromo variant="blog" locale={locale} src={`article-${slug}`.slice(0, 60)} />
          </div>
          {partnerBox && <PartnerBox slug={slug} locale={locale} partners={partnerBox.partners} banner={partnerBox.banner} />}
          {capture && (
            <div className="mt-12 max-w-[68ch]">
              <AlertCapture context="article" source={`${slug}:end`} locale={locale} prefill={{ country: audience?.slug }} vars={{ country: audienceName }} />
            </div>
          )}

          {hubHref && hubName && (
            <Link
              href={hubHref}
              className="mt-10 inline-flex rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              {t("seeOpenRoles", { name: hubName })} →
            </Link>
          )}

          {relatedJobs.length > 0 && (
            <div className="mt-14 rounded-2xl border border-line bg-paper-soft p-8">
              <h2 className="font-display text-xl font-semibold text-text">
                {t("relatedJobsTitle")}
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {relatedJobs.map((job) => (
                  <JobCard
                    key={job.id}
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
                ))}
              </div>
            </div>
          )}

          {ask.length > 0 && (
            <section className="mt-14 rounded-2xl border border-surface-border bg-surface p-6">
              <h2 className="font-display text-xl font-semibold text-text">{t("askTitle")}</h2>
              <dl className="mt-4 space-y-4">
                {ask.map((x) => (
                  <div key={x.q}>
                    <dt className="text-sm font-semibold text-text">{x.q}</dt>
                    <dd className="mt-1 text-sm text-text-muted">{x.a}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {alternativeArticles.length > 0 && (
            <div className="mt-14">
              <h2 className="font-display text-xl font-semibold text-text">{t("alternativesTitle")}</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {alternativeArticles.map((a) => (
                  <ArticleCard
                    key={a.slug}
                    slug={a.slug}
                    title={a.translation?.title ?? ""}
                    excerpt={a.translation?.excerpt ?? ""}
                    publishedAt={a.publishedAt}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}

          {siblings.length > 0 && (
            <div className="mt-14">
              <h2 className="font-display text-xl font-semibold text-text">{t("moreIn", { topic: t(`clusters.${cluster}.name`) })}</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {siblings.map((a) => (
                  <ArticleCard key={a.slug} slug={a.slug} title={a.translation?.title ?? ""} excerpt={a.translation?.excerpt ?? ""} publishedAt={a.publishedAt} locale={locale} />
                ))}
              </div>
            </div>
          )}
        </article>

        {headings.length > 0 && (
          <aside className="hidden lg:block">
            <div className="sticky top-24">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t("tableOfContents")}
              </h3>
              <ul className="mt-3 space-y-2 border-l border-line pl-4 text-sm">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="text-text-muted hover:text-accent-strong">
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
      <ArticleSignupBar slug={slug} locale={locale} />
    </Container>
  );
}
