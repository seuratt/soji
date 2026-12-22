import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { snapMinPay } from "@/lib/alerts";
import { JobListingView } from "@/components/job-listing-view";
import { resolvePage } from "@/components/collection-pages";
import {
  getCountryCollection,
  getLanguageCollection,
  getNewCollection,
  getPayCollection,
} from "@/lib/facet-collections";
import { countryName, languageName } from "@/lib/job-facets";
import { slicePage, totalPagesFor } from "@/lib/pagination";
import { indexAlternates } from "@/lib/seo";
import { canApplyData, canApplyPath } from "@/lib/can-i-apply";
import { countryFactsLine } from "@/lib/country-hubs";
import { hubSearchForm, hubTitle, hubVariant } from "@/lib/hub-search-forms";
import { getExperimentConfig } from "@/lib/experiments";
import { Link } from "@/i18n/navigation";
import { countryHubLink } from "@/lib/world/geo-hubs";
import { geoHubCopy } from "@/lib/world/geo-hub-copy";

export type FacetKind = "language" | "pay" | "country" | "new";

const withPage = (base: string, p: number) => (p === 1 ? base : `${base}/page/${p}`);

type Loaded = {
  base: string;
  title: string;
  metaTitle: string;
  description: string;
  paragraphs: string[];
  crumbName: string;
  jobs: Awaited<ReturnType<typeof getLanguageCollection>> extends infer T ? (T extends { jobs: infer J } ? J : never) : never;
  indexable: boolean;
  /** Indexed in English only: canonical, no hreflang. */
  englishOnly?: boolean;
  paginate: boolean;
  savePrefill?: { fields?: string[]; country?: string | null; minPay?: number | null; label: string };
  /** Priority country pages (English): links to the country's own "Can I apply" and pay pages. */
  countryLinks?: { href: string; label: string }[];
  worldLink?: { href: string; label: string };
  /** AI hubs with a searched form: shows the answer block (SEO-16). */
  answerTopic?: string;
};

async function load(kind: FacetKind, key: string, locale: string): Promise<Loaded | null> {
  const t = await getTranslations({ locale, namespace: "facets" });
  // English language/country hubs run the e9 title test ("AI training" vs "AI trainer"), split by hub (SEO-15).
  const e9 = kind === "language" || kind === "country" ? (await getExperimentConfig().catch(() => null))?.["e9-hub-titles"] : null;

  if (kind === "language") {
    const c = await getLanguageCollection(key, locale);
    if (!c) return null;
    const name = languageName(c.facet.code, locale);
    // Searched form ("AI training jobs in Arabic") for the title, H1 and description (SEO-14).
    const form = hubSearchForm("language", key, locale, name, hubVariant("language", key, locale, e9))!;
    return {
      base: `jobs/language/${key}`,
      title: form,
      answerTopic: form,
      metaTitle: hubTitle(form, locale),
      description: `${form}. ${t("languageMetaDescription", { count: c.stats.count, name })}`,
      // The count lives in the generated intro (job-listing-view); the lead line stays count-free to avoid saying it twice.
      paragraphs: [t("languageLead", { name }), t("languageHow")],
      crumbName: name,
      jobs: c.jobs,
      indexable: c.indexable,
      paginate: true,
    };
  }

  if (kind === "pay") {
    const c = await getPayCollection(key, locale);
    if (!c) return null;
    const amount = String(c.band);
    return {
      base: `jobs/pay/${key}`,
      title: t("payH1", { amount }),
      metaTitle: t("payMetaTitle", { amount }),
      description: t("payMetaDescription", { count: c.stats.count, amount }),
      paragraphs: [t("payLead", { amount }), t("payNote")],
      crumbName: t("payChip", { amount }),
      jobs: c.jobs,
      indexable: c.indexable,
      paginate: true,
      savePrefill: { minPay: snapMinPay(c.band), label: t("payChip", { amount }) },
    };
  }

  if (kind === "country") {
    const c = await getCountryCollection(key, locale);
    if (!c) return null;
    const country = countryName(c.facet.iso, locale);
    // Priority market indexed in English on worldwide roles: it carries its own numbers and links (country-hubs.ts).
    const priority = c.indexing === "en" && locale === "en";
    const inText = c.facet.slug === "philippines" ? `the ${country}` : country;
    const own = priority ? canApplyData(c.jobs, c.facet.iso) : null;
    const form = hubSearchForm("country", key, locale, country, hubVariant("country", key, locale, e9))!;
    return {
      base: `jobs/country/${key}`,
      title: form,
      answerTopic: form,
      metaTitle: hubTitle(form, locale),
      description: priority
        ? `${form}. ${c.jobs.length} open remote roles accept applicants from ${inText}: pay per hour, platform and where each one is open.`
        : `${form}. ${t("countryMetaDescription", { specific: c.specificCount, country })}`,
      paragraphs: [t("countryLead", { country }), ...(priority ? [countryFactsLine(inText, c.jobs, c.specificCount)] : []), t("countryNote")],
      countryLinks: own
        ? [{ href: canApplyPath(c.facet.slug), label: `Can I apply from ${inText}?` }, ...(own.payPage ? [{ href: own.payPage, label: `AI training pay in ${inText}` }] : [])]
        : undefined,
      crumbName: country,
      jobs: c.jobs,
      indexable: c.indexable,
      paginate: true,
      englishOnly: c.indexing === "en",
      savePrefill: { country: c.facet.slug, label: country },
      // Cross-link to the Worldwide country hub (all roles of the country), only while the hubs are on.
      worldLink: await countryHubLink(c.facet.iso).then((href) => (href ? { href, label: geoHubCopy(locale).countryTitle(c.facet.iso, country) } : undefined)),
    };
  }

  const c = await getNewCollection(locale);
  if (!c) return null;
  return {
    base: "jobs/new",
    title: t("newH1"),
    metaTitle: t("newMetaTitle"),
    description: t("newMetaDescription"),
    paragraphs: [c.days === 7 ? t("newIntro7", { count: c.total }) : t("newIntro30", { count: c.total })],
    crumbName: t("newThisWeek"),
    jobs: c.jobs,
    indexable: c.jobs.length > 0,
    paginate: false,
  };
}

export async function facetMetadata(kind: FacetKind, key: string, locale: string, page: number): Promise<Metadata> {
  const f = await load(kind, key, locale);
  if (!f) return {};
  const root = await getTranslations({ locale });
  return {
    title: f.metaTitle + (page > 1 ? ` — ${root("pageSuffix", { page })}` : ""),
    description: f.description,
    alternates: indexAlternates(locale, withPage(f.base, page), f.indexable && !f.englishOnly),
    robots: f.indexable ? undefined : { index: false, follow: true },
  };
}

export async function FacetView({ kind, facetKey, locale, page }: { kind: FacetKind; facetKey: string; locale: string; page: number }) {
  const f = await load(kind, facetKey, locale);
  if (!f) notFound();
  const totalPages = f.paginate ? totalPagesFor(f.jobs.length) : 1;
  if (page > totalPages) notFound();
  const t = await getTranslations({ locale, namespace: "browse" });
  const links = [...(f.countryLinks ?? []), ...(f.worldLink ? [f.worldLink] : [])];

  return (
    <JobListingView
      locale={locale}
      path={withPage(f.base, page)}
      title={f.title}
      paragraphs={page > 1 ? [] : f.paragraphs}
      jobs={f.paginate ? slicePage(f.jobs, page) : f.jobs}
      totalCount={f.jobs.length}
      allJobs={f.jobs}
      savePrefill={f.savePrefill}
      answerTopic={f.answerTopic}
      extra={links.length ? (
        <p className="mt-10 flex flex-wrap gap-2 text-sm">
          {links.map((x) => (
            <Link key={x.href} href={x.href} className="inline-block rounded-full border border-line px-3 py-1.5 text-text-muted hover:text-text">{x.label} →</Link>
          ))}
        </p>
      ) : undefined}
      pagination={f.paginate ? { page, totalPages, hrefFor: (p) => `/${withPage(f.base, p)}` } : undefined}
      thin={!f.indexable}
      crumbs={[
        { name: t("allJobs"), path: "jobs" },
        { name: f.crumbName, path: f.base },
      ]}
    />
  );
}

export { resolvePage };
