import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { getTermData } from "@/lib/glossary-data";
import { getGlossaryTerm, termInSentence, termText } from "@/lib/glossary";
import { toCardData } from "@/lib/job-collections";
import { usd } from "@/lib/pay-index";
import { clipWords } from "@/lib/job-meta";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

// The definitions are static; the linked roles and pay follow the job catalogue.
export const revalidate = 300;

// Empty list + revalidate turns on ISR for this dynamic segment (like the job hubs): pages are rendered on first request and
// then served from cache, instead of on every request (QA D5a F5-3).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ locale: string; term: string }> };

/** "RLHF (reinforcement learning…)" → "RLHF" for running text. */
const short = (name: string) => name.replace(/\s*\(.*\)$/, "");
const ROLES_SHOWN = 9;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, term } = await params;
  const t = getGlossaryTerm(term);
  if (!t) return {};
  const tg = await getTranslations({ locale, namespace: "glossary" });
  const text = termText(t, locale);
  return {
    title: `${text.q}${tg("titleSuffix")}`,
    description: clipWords(text.def),
    alternates: pageAlternates(locale, `glossary/${t.slug}`),
  };
}

export default async function GlossaryTermPage({ params }: Props) {
  const { locale, term } = await params;
  setRequestLocale(locale);
  const data = await getTermData(term, locale);
  if (!data) notFound();
  const tg = await getTranslations("glossary");
  const text = termText(data.term, locale);
  // Running text uses the lower-case form ("mention red teaming"); chips and headings keep the name as written.
  const name = termInSentence(text.name, locale);
  const url = localizedUrl(locale, `glossary/${data.term.slug}`);
  const setUrl = localizedUrl(locale, "glossary");

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: tg("eyebrow"), url: setUrl },
      { name: text.name, url },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "DefinedTerm",
      name: text.name,
      description: text.def,
      url,
      inLanguage: locale,
      inDefinedTermSet: { "@type": "DefinedTermSet", name: tg("setName"), url: setUrl },
    },
  ];

  return (
    <Container className="py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <div className="mx-auto max-w-3xl">
        <Link href="/glossary" className="text-sm font-medium text-text-muted hover:text-text">← {tg("back")}</Link>
        <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-accent-strong">{tg("eyebrow")}</p>
        <h1 className="font-display mt-2 text-3xl font-semibold text-text sm:text-4xl">{text.q}</h1>
        <p className="mt-5 text-lg leading-relaxed text-text">{text.def}</p>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-text">{tg("workTitle")}</h2>
          <p className="mt-3 leading-relaxed text-text-muted">{text.work}</p>
        </section>

        {data.pay && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-semibold text-text">{tg("payTitle")}</h2>
            <p className="mt-3 leading-relaxed text-text-muted">
              {tg("pay", { priced: data.pay.n, term: name, median: usd(data.pay.median), low: usd(data.pay.p25), high: usd(data.pay.p75), date: formatDate(data.updated ?? new Date(), locale) })}{" "}
              <Link href="/pay-index" className="font-semibold text-accent-strong hover:underline">{tg("payIndexLink")} →</Link>
            </p>
          </section>
        )}
      </div>

      <section className="mx-auto mt-12 max-w-5xl">
        <h2 className="font-display text-2xl font-semibold text-text">{tg("rolesTitle", { term: name })}</h2>
        <p className="mt-2 text-sm text-text-muted">{data.roles.length ? tg("rolesCount", { n: data.roles.length }) : tg("rolesNone", { term: name })}</p>
        {data.roles.length > 0 && (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.roles.slice(0, ROLES_SHOWN).map((job) => <JobCard key={job.id} job={toCardData(job)} />)}
          </div>
        )}
        <p className="mt-6 text-sm">
          <Link href="/jobs" className="font-semibold text-accent-strong hover:underline">{tg("allRoles")} →</Link>
        </p>
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-sm font-semibold text-text">{tg("relatedTitle")}</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {data.term.related.map((slug) => {
            const r = getGlossaryTerm(slug)!;
            return (
              <li key={slug}>
                <Link href={`/glossary/${slug}`} className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text">
                  {short(termText(r, locale).name)}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </Container>
  );
}
