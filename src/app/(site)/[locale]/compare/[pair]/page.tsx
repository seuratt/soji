import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { parsePair, payAnswer, type CompareSide, type CompareT } from "@/lib/compare";
import { getCompareData } from "@/lib/compare-data";
import { CompareTable } from "@/components/compare-table";
import { processLabels } from "@/lib/platform-page";
import { lastChecked, type ProcessT } from "@/lib/platform-process";
import { listFormat } from "@/lib/job-extras/extras";
import { AuthorByline } from "@/components/author-byline";
import { reviewedPageJsonLd } from "@/lib/authors";
import { breadcrumbJsonLd, jsonLdString, localizedPath, localizedUrl, pageAlternates } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; pair: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, pair } = await params;
  const parsed = parsePair(pair);
  if (!parsed) return {};
  const t = await getTranslations({ locale, namespace: "compare" });
  const [a, b] = parsed.platforms.map((p) => p.name);
  return {
    title: t("title", { a, b }),
    description: t("metaDescription", { a, b }),
    alternates: pageAlternates(locale, `compare/${parsed.canonical}`),
  };
}

/** /compare/{a}-vs-{b} (SEO-20): which pays more today, side-by-side facts, FAQ; the reversed pair 308s to the canonical one. */
export default async function ComparePage({ params }: { params: Params }) {
  const { locale, pair } = await params;
  setRequestLocale(locale);
  const parsed = parsePair(pair);
  if (!parsed) notFound();
  if (pair !== parsed.canonical) permanentRedirect(localizedPath(locale, `compare/${parsed.canonical}`));
  const data = await getCompareData(parsed.canonical, locale);
  if (!data) notFound();

  const [t, tp, tl] = await Promise.all([getTranslations("compare"), getTranslations("platformProcess"), getTranslations("platforms")]);
  const tc = t as unknown as CompareT;
  const or = listFormat(locale, "disjunction");
  const date = formatDate(data.lastUpdated ?? new Date(), locale);
  const sides = data.sides.map((s) => ({ ...s, labels: processLabels(s.process, tp as unknown as ProcessT, or) }));
  const [A, B] = sides;
  const side = (s: (typeof sides)[number]): CompareSide => ({ name: s.platform.name, listed: s.vs.listed, roles: s.vs.roles, median: s.vs.median, n: s.vs.n });
  const pay = payAnswer(side(A), side(B), date, tc);
  const roles = t("roles", { a: A.platform.name, ra: A.vs.roles, b: B.platform.name, rb: B.vs.roles });
  const answer = [pay, roles, t("close")].join(" ");

  const payLine = (s: (typeof sides)[number]) =>
    s.labels.methods ? t("payLine", { name: s.platform.name, methods: s.labels.methods, cadence: s.labels.cadence ? ` (${s.labels.cadence})` : "" }) : t("unsourced", { name: s.platform.name });
  const faq: { q: string; a: string }[] = [
    { q: t("qPay", { a: A.platform.name, b: B.platform.name }), a: pay },
    { q: t("qRoles", { a: A.platform.name, b: B.platform.name }), a: roles },
  ];
  if (A.labels.methods || B.labels.methods) faq.push({ q: t("qPays", { a: A.platform.name, b: B.platform.name }), a: `${payLine(A)} ${payLine(B)}` });
  if (A.labels.interview || B.labels.interview) {
    faq.push({
      q: t("qScreen", { a: A.platform.name, b: B.platform.name }),
      a: sides.map((s) => (s.labels.interview ? t("screenLine", { name: s.platform.name, interview: s.labels.interview }) : t("unsourced", { name: s.platform.name }))).join(" "),
    });
  }

  const url = localizedUrl(locale, `compare/${parsed.canonical}`);
  const title = t("title", { a: A.platform.name, b: B.platform.name });
  // Author and reviewer (SEO-17, QA final F-3): the reviewed date is the last check of the sourced facts on the page.
  const ta = await getTranslations("author");
  const reviewed = lastChecked(sides.map((s) => s.process)) ?? data.lastUpdated ?? new Date();
  const jsonLd = [
    reviewedPageJsonLd(locale, ta("role"), url, title, reviewed),
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: tl("h1"), url: localizedUrl(locale, "platforms") },
      { name: title, url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <Link href="/platforms" className="text-sm font-medium text-text-muted hover:text-text">
        ← {tl("h1")}
      </Link>
      <div className="mt-6 max-w-3xl">
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">{title}</h1>
        <AuthorByline locale={locale} reviewed={reviewed} />
        <p className="mt-5 text-lg font-medium leading-relaxed text-text">{answer}</p>
      </div>

      <section className="mt-12" aria-labelledby="compare-table">
        <h2 id="compare-table" className="font-display text-2xl font-semibold text-text">{t("tableTitle")}</h2>
        <CompareTable locale={locale} sides={sides} />
        <p className="mt-3 max-w-3xl text-xs text-text-muted">{t("sourcesNote")}</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {sides.map((s) => (
            <li key={s.platform.id}>
              <Link href={`/platforms/${s.platform.id}`} className="font-medium text-accent-strong hover:underline">{t("dataPage", { name: s.platform.name })} →</Link>
            </li>
          ))}
          {data.guides.map((g) => (
            <li key={g.slug}>
              <Link href={`/blog/${g.slug}`} className="font-medium text-accent-strong hover:underline">{t("guideLink", { title: g.translation?.title ?? g.slug })} →</Link>
            </li>
          ))}
        </ul>
      </section>

      {data.editorial && (
        <section className="mt-16 max-w-3xl" aria-labelledby="compare-guide">
          <h2 id="compare-guide" className="font-display text-2xl font-semibold text-text">{t("guideTitle", { title: data.editorial.title })}</h2>
          <div className="prose-article mt-6">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.editorial.content}</ReactMarkdown>
          </div>
        </section>
      )}

      <section className="mt-16 max-w-3xl" aria-labelledby="compare-faq">
        <h2 id="compare-faq" className="font-display text-2xl font-semibold text-text">{t("faqTitle")}</h2>
        <dl className="mt-6 space-y-5">
          {faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-text">{f.q}</dt>
              <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Container>
  );
}
