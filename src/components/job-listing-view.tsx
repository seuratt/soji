import { getTranslations } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Link } from "@/i18n/navigation";
import { BrowseChips } from "@/components/browse-chips";
import { AlertCapture } from "@/components/alert-capture";
import { Pagination } from "@/components/pagination";
import { toCardData } from "@/lib/job-collections";
import { breadcrumbJsonLd, jsonLdString, localizedUrl } from "@/lib/seo";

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
  payRange,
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
  /** Listed hourly pay range of the collection (shown in the FAQ when known). */
  payRange?: { min: string; max: string } | null;
}) {
  const t = await getTranslations({ locale, namespace: "browse" });
  const tf = await getTranslations({ locale, namespace: "listingFaq" });
  const page1 = (pagination?.page ?? 1) === 1;
  const faq = [
    { q: tf("q1"), a: tf("a1") },
    ...(payRange ? [{ q: tf("q2"), a: tf("a2", payRange) }] : []),
    { q: tf("q3"), a: tf("a3") },
    { q: tf("q4"), a: tf("a4") },
  ];
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  const itemList = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: localizedUrl(locale, path),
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
        dangerouslySetInnerHTML={{ __html: jsonLdString([itemList, breadcrumbs, faqJsonLd]) }}
      />
      <Link href="/jobs" className="text-sm font-medium text-text-muted hover:text-text">
        ← {t("allJobs")}
      </Link>

      <div className="mt-6 max-w-3xl">
        <h1 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl">
          {title}
        </h1>
        <div className="mt-4 space-y-3 leading-relaxed text-text-muted">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {thin && <p className="mt-4 text-sm text-text-muted">{t("thinNotice")}</p>}
      </div>

      <h2 className="font-display mt-12 text-2xl font-semibold text-text">{t("openRoles")}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {jobs.map((job) => (
          <JobCard key={job.id} job={toCardData(job)} />
        ))}
      </div>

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
