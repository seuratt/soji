import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { JobsIndex, jobsTotalPages } from "@/components/jobs-index";
import { notFound } from "next/navigation";
import { parsePage } from "@/lib/pagination";

// Internal search results: always dynamic and never indexed.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: true } };

export default async function JobsSearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { locale } = await params;
  const { q, page: rawPage } = await searchParams;
  setRequestLocale(locale);
  const page = parsePage(rawPage) ?? 1;
  if (page > (await jobsTotalPages(locale, q))) notFound();
  return <JobsIndex locale={locale} page={page} q={q} search />;
}
