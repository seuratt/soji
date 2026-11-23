import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JobsIndex, jobsTotalPages } from "@/components/jobs-index";
import { parsePage } from "@/lib/pagination";
import { localizedPath, pageAlternates } from "@/lib/seo";

export const revalidate = 300;

// Empty list: nothing is built ahead of time; each page is generated on first request, then cached (ISR).
export function generateStaticParams() {
  return [];
}

type Params = Promise<{ locale: string; n: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, n } = await params;
  const page = parsePage(n);
  if (!page || page === 1) return {};
  const t = await getTranslations({ locale, namespace: "jobs" });
  const root = await getTranslations({ locale });
  return {
    title: `${t("title")} — ${root("pageSuffix", { page })}`,
    description: t("subtitle"),
    alternates: pageAlternates(locale, `jobs/page/${page}`),
  };
}

export default async function JobsPageN({ params }: { params: Params }) {
  const { locale, n } = await params;
  setRequestLocale(locale);
  const page = parsePage(n);
  if (!page) notFound();
  if (page === 1) permanentRedirect(localizedPath(locale, "jobs"));
  if (page > (await jobsTotalPages(locale))) notFound();
  return <JobsIndex locale={locale} page={page} />;
}
