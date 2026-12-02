import { getTranslations } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { BrowseChips } from "@/components/browse-chips";
import { AlertCapture } from "@/components/alert-capture";
import { Pagination } from "@/components/pagination";
import { UpdatedLine } from "@/components/updated-line";
import { toCardData } from "@/lib/job-collections";
import { breadcrumbJsonLd, jsonLdString, localizedUrl } from "@/lib/seo";
import { hubAnswer, hubFacts, hubFaq, hubIntro, type HubT } from "@/lib/hub-intro";

type Job = Parameters<typeof toCardData>[0];

/** Shared layout for category / company aggregator pages. */
export async function JobListingView({
  locale,
  path,
  title,
  paragraphs,
  jobs,
  thin,
  crumbs,
  activeCategory,
  activeCompany,
  extra,
  savePrefill,
  pagination,
  totalCount,
  allJobs,
  answerTopic,
}: {
  locale: string;
  path: string;
  title: string;
  paragraphs: string[];
  jobs: Job[];
  thin: boolean;
  crumbs: { name: string; path: string }[];
  activeCategory?: string;
  activeCompany?: string;
  extra?: React.ReactNode;
  /** When set, a "save this search" sign-up follows the list with these alert preferences pre-filled. */
  savePrefill?: { fields?: string[]; country?: string | null; minPay?: number | null; label: string };
  pagination?: { page: number; totalPages: number; hrefFor: (page: number) => string };
  /** Total jobs in the whole collection (jobs prop is only the current page). */
  totalCount?: number;
  /** Every job of the collection (all pages): the data intro and FAQ are computed from it (traffic plan S6). */
  allJobs: Job[];
  /** AI hubs: the searched form; turns on the 40–60 word answer block at the top, which also opens the FAQ (SEO-16). */
  answerTopic?: string;
}) {
  const t = await getTranslations({ locale, namespace: "browse" });
  const tf = await getTranslations({ locale, namespace: "listingFaq" });
  const th = (await getTranslations({ locale, namespace: "hubIntro" })) as unknown as HubT;
  const page1 = (pagination?.page ?? 1) === 1;
  // Intro and FAQ come from the collection's own numbers; only the factual answers go into FAQPage markup.
  const facts = hubFacts(allJobs);
  const answer = page1 && answerTopic ? hubAnswer(facts, th, locale, answerTopic) : null;
  const dataFaq = [...(answer ? [{ q: th("qAnswer"), a: answer }] : []), ...hubFaq(facts, th, locale)];
  const faq = [...dataFaq, { q: tf("q4"), a: tf("a4") }];
  const faqJsonLd =
    page1 && dataFaq.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: dataFaq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }
      : null;
  // The generated paragraph follows the hub's own introduction (first paragraph), on page 1 only.
  const shown = page1 && paragraphs.length > 0 ? [paragraphs[0], hubIntro(facts, th, locale), ...paragraphs.slice(1)] : paragraphs;

  const itemList = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: localizedUrl(locale, path),
    ...(facts.updatedAt && { dateModified: facts.updatedAt.toISOString() }),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: totalCount ?? jobs.length,
      itemListElement: jobs.map((job, i) => ({
        "@type": "ListItem",
        position: ((pagination?.page ?? 1) - 1) * jobs.length + i + 1,
        url: localizedUrl(locale, `jobs/${job.slug}`),
        name: job.translation?.title,
      })),
    },
  };
  const breadcrumbs = breadcrumbJsonLd(
    [{ name: t("home"), path: "" }, ...crumbs].map((c) => ({
      name: c.name,
      url: localizedUrl(locale, c.path),
    })),
  );

  return (
    <Container className="py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd ? [itemList, breadcrumbs, faqJsonLd] : [itemList, breadcrumbs]) }}
      />
      <Link href="/jobs" className="text-sm font-medium text-text-muted hover:text-text">
        ← {t("allJobs")}
      </Link>

      <div className="mt-6 max-w-3xl">
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">
          {title}
        </h1>
        <UpdatedLine locale={locale} date={facts.updatedAt} />
        {answer && <p className="mt-4 text-lg font-medium leading-relaxed text-text">{answer}</p>}
        <div className="mt-4 space-y-3 leading-relaxed text-text-muted">
          {shown.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {thin && <p className="mt-4 text-sm text-text-muted">{t("thinNotice")}</p>}
      </div>

      {/* An AI hub can have only Tech & Startups roles (shown in `extra`): no empty "Open roles" block then (SEO-25). */}
      {jobs.length > 0 && (
        <>
          <h2 className="font-display mt-12 text-2xl font-semibold text-text">{t("openRoles")}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={toCardData(job)} />
            ))}
          </div>
        </>
      )}

      {pagination && (
        <Pagination
          locale={locale}
          page={pagination.page}
          totalPages={pagination.totalPages}
          hrefFor={pagination.hrefFor}
        />
      )}

      {savePrefill && (
        <div className="mt-12 max-w-3xl">
          <AlertCapture
            context="jobs-list"
            variant="inline"
            source="save-search"
            locale={locale}
            prefill={{ fields: savePrefill.fields, country: savePrefill.country, minPay: savePrefill.minPay }}
            vars={{ filters: savePrefill.label }}
          />
        </div>
      )}

      {extra}

      {page1 && (
        <section className="mt-16 max-w-3xl">
          <h2 className="font-display text-2xl font-semibold text-text">{tf("title")}</h2>
          <dl className="mt-6 space-y-5">
            {faq.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-text">{f.q}</dt>
                <dd className="mt-1.5 leading-relaxed text-text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="mt-16 border-t border-line pt-10">
        <BrowseChips
          locale={locale}
          activeCategory={activeCategory}
          activeCompany={activeCompany}
          heading={t("relatedFields")}
          up
        />
      </div>
    </Container>
  );
}
