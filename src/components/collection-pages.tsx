import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { JobListingView } from "@/components/job-listing-view";
import { JobCard } from "@/components/job-card";
import { getCategoryCollection, getCompanyCollection, getRoleCollection, getRoleEntries, payParts } from "@/lib/job-collections";
import { pickLoc } from "@/lib/job-roles";
import { clipWords } from "@/lib/job-meta";
import { companyIntro, pick } from "@/lib/job-taxonomy";
import { PAGE_SIZE, parsePage, slicePage, totalPagesFor } from "@/lib/pagination";
import { indexAlternates, localizedPath } from "@/lib/seo";
import { getArticleBySlug } from "@/lib/articles";
import { everyRoleShowsHourlyPay } from "@/lib/hub-intro";
import { hubSearchForm, hubTitle, hubVariant } from "@/lib/hub-search-forms";
import { getExperimentConfig } from "@/lib/experiments";

/** Tech & Startups AI-training roles shown on an AI hub (page 1); the rest are one click away in the Tech list. */
const TECH_SHOWN = 12;

const withPage = (base: string, p: number) => (p === 1 ? base : `${base}/page/${p}`);

/** Searched form of a field hub, with the e9 "AI training" / "AI trainer" variant on English hubs (SEO-14/15). */
async function categoryForm(category: string, locale: string, name: string) {
  const exp = (await getExperimentConfig().catch(() => null))?.["e9-hub-titles"];
  return hubSearchForm("category", category, locale, name, hubVariant("category", category, locale, exp));
}

/** Resolve a `[n]` route param into a valid page (404 / redirect when not). */
export function resolvePage(raw: string | undefined, locale: string, base: string) {
  const page = parsePage(raw);
  if (!page) notFound();
  if (raw !== undefined && page === 1) permanentRedirect(localizedPath(locale, base));
  return page;
}

/* ------------------------------ category ------------------------------ */

export async function categoryMetadata(locale: string, category: string, page: number): Promise<Metadata> {
  const data = await getCategoryCollection(category, locale);
  if (!data) return {};
  const t = await getTranslations({ locale, namespace: "browse" });
  const root = await getTranslations({ locale });
  const name = pick(data.category.name, locale);
  const pay = payParts(data.stats);
  const suffix = page > 1 ? ` — ${root("pageSuffix", { page })}` : "";
  // The searched form ("AI training jobs for lawyers") leads the title, H1 and description (SEO-14).
  const form = await categoryForm(category, locale, name);
  const description = t("categoryMetaDescription", {
    count: data.stats.count,
    name,
    pay: pay ? t("payRangeShort", pay) : t("payNone"),
    companies: data.stats.companies.join(", "),
  });
  return {
    title: (form ? hubTitle(form, locale) : t("categoryMetaTitle", { name })) + suffix,
    description: form ? `${form}. ${description}` : description,
    alternates: indexAlternates(locale, withPage(`jobs/category/${category}`, page), data.indexable),
    robots: data.indexable ? undefined : { index: false, follow: true },
  };
}

export async function CategoryView({ locale, category, page }: { locale: string; category: string; page: number }) {
  const data = await getCategoryCollection(category, locale);
  if (!data) notFound();
  const totalPages = totalPagesFor(data.jobs.length);
  if (page > totalPages) notFound();

  const t = await getTranslations({ locale, namespace: "browse" });
  const name = pick(data.category.name, locale);
  const base = `jobs/category/${category}`;
  const form = await categoryForm(category, locale, name);

  // The introduction only appears on page 1 (later pages would repeat it).
  const paragraphs =
    page > 1
      ? []
      : [
          pick(data.category.blurb, locale),
          t("categoryHow", { name }),
        ];

  return (
    <JobListingView
      locale={locale}
      path={withPage(base, page)}
      title={form ?? t("categoryH1", { name })}
      answerTopic={form ?? undefined}
      paragraphs={paragraphs}
      jobs={slicePage(data.jobs, page)}
      totalCount={data.jobs.length}
      allJobs={data.jobs}
      pagination={{ page, totalPages, hrefFor: (p) => `/${withPage(base, p)}` }}
      thin={!data.indexable}
      crumbs={[
        { name: t("allJobs"), path: "jobs" },
        { name, path: base },
      ]}
      activeCategory={category}
      savePrefill={{ fields: [category], label: name }}
    />
  );
}

/* -------------------------------- role -------------------------------- */

/** Search-intent H1/title with the live count; "(Paid Hourly)" only when every listed role shows an hourly pay range. */
function roleHeadline(
  data: NonNullable<Awaited<ReturnType<typeof getRoleCollection>>>,
  locale: string,
  t: (key: "headlineCount" | "headlinePaid", values: Record<string, string | number>) => string,
) {
  if (!data.role.headline) return null;
  const base = pickLoc(data.role.headline, locale);
  const headline = everyRoleShowsHourlyPay(data.jobs) ? t("headlinePaid", { headline: base }) : base;
  return t("headlineCount", { headline, count: data.jobs.length });
}

export async function roleMetadata(locale: string, role: string, page: number): Promise<Metadata> {
  const data = await getRoleCollection(role, locale);
  if (!data) return {};
  const t = await getTranslations({ locale, namespace: "roles" });
  const tb = await getTranslations({ locale, namespace: "browse" });
  const root = await getTranslations({ locale });
  const name = pickLoc(data.role.name, locale);
  const pay = payParts(data.stats);
  const suffix = page > 1 ? ` — ${root("pageSuffix", { page })}` : "";
  const headline = roleHeadline(data, locale, t);
  // AI training hubs (SEO-25): the searched form is the title; the count includes their Tech & Startups AI-training roles.
  const form = data.role.aiHub ? pickLoc(data.role.aiHub.form, locale) : null;
  const total = data.stats.count + data.tech.length;
  return {
    title: (form ? hubTitle(form, locale) : headline ?? t("metaTitle", { name })) + suffix,
    // Hourly pay (range and "hourly pay shown") is mentioned only when every listed role shows hourly USD pay.
    // AI training hubs: count, listed pay when there is any, then what the work is, cut on a word at 160 characters (QA FINAL_1
    // FQ-4); no "checked daily" claim.
    description: form
      ? clipWords(`${t("metaAiHub", { form, count: total, pay: pay ? t("metaAiHubPay", pay) : "" })} ${pickLoc(data.role.intro, locale)}`, 160)
      : everyRoleShowsHourlyPay(data.jobs) && data.tech.length === 0
        ? t("metaDescription", { count: data.stats.count, name, pay: pay ? `${tb("payRange", pay)} ` : "" })
        : t("metaDescriptionNoHourly", { count: total, name }),
    alternates: indexAlternates(locale, withPage(`jobs/role/${role}`, page), data.indexable),
    robots: data.indexable ? undefined : { index: false, follow: true },
  };
}

export async function RoleView({ locale, role, page }: { locale: string; role: string; page: number }) {
  const data = await getRoleCollection(role, locale);
  if (!data) notFound();
  const totalPages = totalPagesFor(data.jobs.length);
  if (page > totalPages) notFound();

  const t = await getTranslations({ locale, namespace: "browse" });
  const tr = await getTranslations({ locale, namespace: "roles" });
  const name = pickLoc(data.role.name, locale);
  const base = `jobs/role/${role}`;
  const others = (await getRoleEntries(locale)).filter((r) => r.role.slug !== role && r.indexable);
  const headline = roleHeadline(data, locale, tr);
  const form = data.role.aiHub ? pickLoc(data.role.aiHub.form, locale) : null;
  const guide = data.role.guide ? await getArticleBySlug(data.role.guide, locale) : null;
  const guideTitle = guide?.published ? guide.translation?.title : null;

  const paragraphs =
    page > 1
      ? []
      : [
          `${pickLoc(data.role.intro, locale)} ${tr(everyRoleShowsHourlyPay(data.jobs) ? "remoteHourly" : "remote")}`,
          tr(data.role.aiHub ? "howAiHub" : "how"),
        ];

  return (
    <JobListingView
      locale={locale}
      path={withPage(base, page)}
      title={form ?? headline ?? name}
      paragraphs={paragraphs}
      jobs={slicePage(data.jobs, page)}
      totalCount={data.jobs.length}
      allJobs={data.jobs}
      pagination={{ page, totalPages, hrefFor: (p) => `/${withPage(base, p)}` }}
      thin={!data.indexable}
      answerTopic={form && data.jobs.length > 0 ? form : undefined}
      crumbs={[
        { name: t("allJobs"), path: "jobs" },
        { name, path: base },
      ]}
      extra={
        <>
          {page === 1 && data.tech.length > 0 && (
            <section className="mt-14">
              <h2 className="font-display text-2xl font-semibold text-text">{tr("techTitle")}</h2>
              <p className="mt-2 max-w-3xl text-sm text-text-muted">{tr("techIntro", { count: data.tech.length })}</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {data.tech.slice(0, TECH_SHOWN).map((j) => (
                  <JobCard
                    key={j.id}
                    job={{ slug: j.slug, href: `/jobs/tech-startups/${j.slug}`, company: j.company, location: j.location, remote: true, salaryMin: null, salaryMax: null, salaryCurrency: "USD", title: j.title, summary: j.summary, verifiedAt: j.lastSeenAt, saveable: false }}
                  />
                ))}
              </div>
            </section>
          )}
          {guideTitle && (
            <p className="mt-12 max-w-3xl">
              <Link href={`/blog/${data.role.guide}`} className="text-sm font-semibold text-accent-strong hover:underline">
                {tr("guideLink", { title: guideTitle })} →
              </Link>
            </p>
          )}
          {others.length > 0 ? (
            <div className="mt-14">
              <h2 className="text-sm font-semibold text-text">{tr("otherRoles")}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {others.map((r) => (
                  <li key={r.role.slug}>
                    <Link
                      href={`/jobs/role/${r.role.slug}`}
                      className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text"
                    >
                      {pickLoc(r.role.name, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      }
    />
  );
}

/* ------------------------------- company ------------------------------ */

export async function companyMetadata(locale: string, company: string, page: number): Promise<Metadata> {
  const data = await getCompanyCollection(company, locale);
  if (!data) return {};
  const t = await getTranslations({ locale, namespace: "browse" });
  const root = await getTranslations({ locale });
  const pay = payParts(data.stats);
  const suffix = page > 1 ? ` — ${root("pageSuffix", { page })}` : "";
  return {
    title: t("companyMetaTitle", { company: data.company }) + suffix,
    description: t("companyMetaDescription", {
      count: data.stats.count,
      company: data.company,
      pay: pay ? t("payRangeShort", pay) : t("payNone"),
    }),
    alternates: indexAlternates(locale, withPage(`jobs/company/${company}`, page), data.indexable),
    robots: data.indexable ? undefined : { index: false, follow: true },
  };
}

export async function CompanyView({ locale, company, page }: { locale: string; company: string; page: number }) {
  const data = await getCompanyCollection(company, locale);
  if (!data) notFound();
  const totalPages = totalPagesFor(data.jobs.length);
  if (page > totalPages) notFound();

  const t = await getTranslations({ locale, namespace: "browse" });
  const base = `jobs/company/${company}`;

  const paragraphs =
    page > 1
      ? []
      : [
          companyIntro(data.company, locale) ?? t("companyGeneric", { company: data.company }),
          t("companyHow"),
        ];

  return (
    <JobListingView
      locale={locale}
      path={withPage(base, page)}
      title={t("companyH1", { company: data.company })}
      paragraphs={paragraphs}
      jobs={slicePage(data.jobs, page)}
      totalCount={data.jobs.length}
      allJobs={data.jobs}
      pagination={{ page, totalPages, hrefFor: (p) => `/${withPage(base, p)}` }}
      thin={!data.indexable}
      crumbs={[
        { name: t("allJobs"), path: "jobs" },
        { name: data.company, path: base },
      ]}
      activeCompany={company}
      extra={
        data.categories.length > 0 ? (
          <div className="mt-14">
            <h2 className="text-sm font-semibold text-text">{t("fieldsHere", { company: data.company })}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {data.categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/jobs/category/${c.slug}`}
                    className="inline-flex rounded-full border border-line px-3.5 py-1.5 text-sm text-text-muted transition-colors hover:border-accent/50 hover:text-text"
                  >
                    {pick(c.name, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null
      }
    />
  );
}

export { PAGE_SIZE };
