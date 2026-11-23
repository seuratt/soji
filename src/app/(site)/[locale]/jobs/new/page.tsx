import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { AlertCapture } from "@/components/alert-capture";
import { Container } from "@/components/container";
import { FacetView, facetMetadata } from "@/components/facet-pages";

// Short cache: this page is about freshness.
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return facetMetadata("new", "new", locale, 1);
}

export default async function NewJobsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <FacetView kind="new" facetKey="new" locale={locale} page={1} />
      <Container className="pb-20">
        <AlertCapture context="jobs-list" variant="inline" source="new" locale={locale} />
      </Container>
    </>
  );
}
