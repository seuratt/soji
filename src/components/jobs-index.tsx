import { getTranslations } from "next-intl/server";
import { Container } from "@/components/container";
import { JobCard } from "@/components/job-card";
import { Reveal } from "@/components/reveal";
import { AlertCapture } from "@/components/alert-capture";
import { BrowseChips } from "@/components/browse-chips";
import { AcademyPromo } from "@/components/academy/academy-promo";
import { Link } from "@/i18n/navigation";
import { Pagination } from "@/components/pagination";
import { UpdatedLine } from "@/components/updated-line";
import { toCardData } from "@/lib/job-collections";
import { getActiveJobs } from "@/lib/jobs";
import { jsonLdString, localizedPath, localizedUrl } from "@/lib/seo";
import { withShowcaseFirst } from "@/lib/showcase";
import { slicePage, totalPagesFor } from "@/lib/pagination";

type ActiveJob = Awaited<ReturnType<typeof getActiveJobs>>[number];

export function filterJobs(jobs: ActiveJob[], q: string | undefined) {
  const query = q?.trim().toLowerCase();
  if (!query) return jobs;
  return jobs.filter((job) =>
    [job.company, job.translation?.title, job.translation?.summary]
      .filter(Boolean)
      .some((field) => field!.toLowerCase().includes(query)),
  );
}

/** Total number of pages of the main listing (used by routes to 404 out-of-range pages). */
export async function jobsTotalPages(locale: string, q?: string) {
  return totalPagesFor(filterJobs(await getActiveJobs(locale), q).length);
}

/** Shared body for /jobs, /jobs/page/N and /jobs/search. */
export async function JobsIndex({
  locale,
  page,
  q,
  search = false,
}: {
  locale: string;
  page: number;
  q?: string;
  search?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "jobs" });
  const ts = await getTranslations({ locale, namespace: "jobsSearch" });
  const filtered = filterJobs(await getActiveJobs(locale), q);
  // Default listing: a mixed showcase first (not for searches, where relevance is the query).
  const all = search ? filtered : withShowcaseFirst(filtered, locale);
  const totalPages = totalPagesFor(all.length);
  const jobs = slicePage(all, page);
  // SEO-08: newest update among the listed roles, shown under the H1 and as the CollectionPage dateModified.
  const updated = all.length ? new Date(Math.max(...all.map((j) => j.updatedAt.getTime()))) : null;

  const hrefFor = (p: number) =>
    search
      ? `/jobs/search?q=${encodeURIComponent(q ?? "")}${p > 1 ? `&page=${p}` : ""}`
      : p === 1
        ? "/jobs"
        : `/jobs/page/${p}`;

  const itemList = search
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: t("title"),
        url: localizedUrl(locale, page === 1 ? "jobs" : `jobs/page/${page}`),
        ...(updated && { dateModified: updated.toISOString() }),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: all.length,
          itemListElement: jobs.map((job, i) => ({
            "@type": "ListItem",
            position: (page - 1) * jobs.length + i + 1,
            url: localizedUrl(locale, `jobs/${job.slug}`),
            name: job.translation?.title,
          })),
        },
      };

  return (
    <Container className="py-14 sm:py-20">
      {itemList && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(itemList) }} />
      )}
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">
          {search ? ts("title") : t("title")}
        </h1>
        {!search && <UpdatedLine locale={locale} date={updated} />}
        <p className="mt-3 text-text-muted">
          {search && q ? ts("resultsFor", { q }) : t("subtitle")}
        </p>
      </div>

      <form action={localizedPath(locale, "jobs/search")} method="get" className="mt-8 flex max-w-lg gap-2.5">
        <input
          type="text"
          name="q"
          defaultValue={q ?? ""}
          placeholder={t("searchPlaceholder")}
          className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          {t("searchButton")}
        </button>
      </form>

      {!search && (
        <div className="mt-8">
          <BrowseChips locale={locale} />
          {!search && page === 1 && <div className="mt-8"><AcademyPromo variant="job" locale={locale} src="jobs-list" /></div>}
        </div>
      )}

      {!search && (
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          <span className="text-text-muted">{t("resultsCount", { count: all.length })}</span>
          <Link href="/jobs/new" className="font-semibold text-accent-strong hover:underline">
            {t("newThisWeekLink")} →
          </Link>
          <span className="flex items-center gap-2" role="group" aria-label={t("sortLabel")}>
            <span className="text-text-muted">{t("sortLabel")}:</span>
            {[
              { href: "/jobs", label: t("sortRelevant"), on: true },
              { href: "/jobs/new", label: t("sortNewest"), on: false },
              { href: "/jobs/pay/100", label: t("sortPay"), on: false },
            ].map((o) => (
              <Link
                key={o.href}
                href={o.href}
                aria-current={o.on ? "true" : undefined}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${o.on ? "border-accent bg-accent-soft text-accent-strong" : "border-line text-text-muted hover:border-accent/50 hover:text-text"}`}
              >
                {o.label}
              </Link>
            ))}
          </span>
        </div>
      )}

      {jobs.length === 0 ? (
        <div className="mx-auto mt-16 max-w-3xl">
          <p className="text-center text-text-muted">{search ? ts("noResults") : t("empty")}</p>
          {search && (
            <>
              <p className="mt-3 text-center text-sm text-text-muted">{t("noResultsHint")}</p>
              <div className="mt-8">
                <BrowseChips locale={locale} />
              </div>
              <div className="mt-8">
                <AlertCapture context="jobs-list" variant="inline" source="search-empty" locale={locale} />
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.slice(0, 6).map((job, i) => (
              <Reveal key={job.id} delay={(i % 3) * 80}>
                <JobCard job={toCardData(job)} />
              </Reveal>
            ))}
          </div>
          {/* Sign-up after the sixth role: the visitor has seen what the list offers. */}
          {jobs.length > 6 && (
            <div className="mx-auto mt-10 max-w-3xl">
              <AlertCapture context="jobs-list" variant="inline" source={search ? "search" : "list"} locale={locale} />
            </div>
          )}
          {jobs.length > 6 && (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {jobs.slice(6).map((job, i) => (
                <Reveal key={job.id} delay={(i % 3) * 80}>
                  <JobCard job={toCardData(job)} />
                </Reveal>
              ))}
            </div>
          )}
        </>
      )}

      <Pagination locale={locale} page={page} totalPages={totalPages} hrefFor={hrefFor} />
    </Container>
  );
}
