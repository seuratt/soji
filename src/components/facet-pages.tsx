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
import { payParts } from "@/lib/job-collections";
import { slicePage, totalPagesFor } from "@/lib/pagination";
import { pageAlternates } from "@/lib/seo";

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
  paginate: boolean;
  payRange?: { min: string; max: string } | null;
  savePrefill?: { fields?: string[]; country?: string | null; minPay?: number | null; label: string };
};

async function load(kind: FacetKind, key: string, locale: string): Promise<Loaded | null> {
  const t = await getTranslations({ locale, namespace: "facets" });

  if (kind === "language") {
    const c = await getLanguageCollection(key, locale);
    if (!c) return null;
    const name = languageName(c.facet.code, locale);
    const companies = c.stats.companies.join(", ");
    return {
      base: `jobs/language/${key}`,
      title: t("languageH1", { name }),
      metaTitle: t("languageMetaTitle", { name }),
      description: t("languageMetaDescription", { count: c.stats.count, name }),
      paragraphs: [t("languageIntro", { count: c.stats.count, name, companies }), t("languageHow")],
      crumbName: name,
      payRange: payParts(c.stats),
      jobs: c.jobs,
      indexable: c.indexable,
      paginate: true,
    };
  }

  if (kind === "pay") {
    const c = await getPayCollection(key, locale);
    if (!c) return null;
    const amount = String(c.band);
    const companies = c.stats.companies.join(", ");
    return {
      base: `jobs/pay/${key}`,
      title: t("payH1", { amount }),
      metaTitle: t("payMetaTitle", { amount }),
      description: t("payMetaDescription", { count: c.stats.count, amount }),
      paragraphs: [t("payIntro", { count: c.stats.count, amount, companies }), t("payNote")],
      crumbName: t("payChip", { amount }),
      payRange: payParts(c.stats),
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
    return {
      base: `jobs/country/${key}`,
      title: t("countryH1", { country }),
      metaTitle: t("countryMetaTitle", { country }),
      description: t("countryMetaDescription", { specific: c.specificCount, country }),
      paragraphs: [t("countryIntro", { specific: c.specificCount, open: c.openCount, country }), t("countryNote")],
      crumbName: country,
      jobs: c.jobs,
      indexable: c.indexable,
      paginate: true,
      savePrefill: { country: c.facet.slug, label: country },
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
    alternates: pageAlternates(locale, withPage(f.base, page)),
    robots: f.indexable ? undefined : { index: false, follow: true },
  };
}

export async function FacetView({ kind, facetKey, locale, page }: { kind: FacetKind; facetKey: string; locale: string; page: number }) {
  const f = await load(kind, facetKey, locale);
  if (!f) notFound();
  const totalPages = f.paginate ? totalPagesFor(f.jobs.length) : 1;
  if (page > totalPages) notFound();
  const t = await getTranslations({ locale, namespace: "browse" });

  return (
    <JobListingView
      locale={locale}
      path={withPage(f.base, page)}
      title={f.title}
      paragraphs={page > 1 ? [] : f.paragraphs}
      jobs={f.paginate ? slicePage(f.jobs, page) : f.jobs}
      totalCount={f.jobs.length}
      payRange={f.payRange}
      savePrefill={f.savePrefill}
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
