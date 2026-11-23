import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { SavedJobsView } from "@/components/saved-jobs-view";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "saved" });
  // Personal page: kept out of search results.
  return { title: t("title"), robots: { index: false, follow: true } };
}

export default async function SavedPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("saved");
  return (
    <Container className="py-14 sm:py-20">
      <h1 className="font-display text-3xl font-semibold text-text sm:text-4xl">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-text-muted">{t("subtitle")}</p>
      <SavedJobsView locale={locale} />
    </Container>
  );
}
