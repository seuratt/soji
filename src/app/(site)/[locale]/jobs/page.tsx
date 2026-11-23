import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JobsIndex } from "@/components/jobs-index";
import { pageAlternates } from "@/lib/seo";

// Cached for 5 minutes (publishing/archiving a job also purges it immediately).
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seo" });
  return { title: t("jobsTitle"), description: t("jobsDescription"), alternates: pageAlternates(locale, "jobs") };
}

export default async function JobsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JobsIndex locale={locale} page={1} />;
}
