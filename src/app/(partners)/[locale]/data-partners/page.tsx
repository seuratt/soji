import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { DataPartnersLanding } from "@/components/data-partners/landing";
import { dpCopy } from "@/lib/data-partners/copy";
import { cleanRef, srcFromParams } from "@/lib/data-partners/programs";
import { dpTurnstileSiteKey } from "@/lib/data-partners/turnstile";
import { jsonLdString, localizedUrl, pageAlternates } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { founderJsonLd, organizationJsonLd } from "@/lib/site-entity";

/**
 * /data-partners: B2B page for companies (brief micro1-empresas/LANDING_PAGE_BRIEF_2026-12-17.md §11–12). Indexable in the
 * seven languages with hreflang, but outside the main sitemap (its own /sitemaps/partners.xml) and never linked from the job
 * pages or the newsletter. Schema: WebPage + FAQPage only (no Organization for the buyer).
 */
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string }>;
const OG_LOCALE: Record<string, string> = { en: "en_US", pt: "pt_PT", es: "es_ES", fr: "fr_FR", de: "de_DE", it: "it_IT", hi: "hi_IN" };
const PAGE_UPDATED = "2026-12-17";

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = dpCopy(locale);
  const og = `${SITE_URL}/data-partners/og.jpg`;
  const social = { openGraph: { images: [{ url: og, width: 1200, height: 630, alt: c.meta.title }] }, twitter: { images: [og] } };
  return {
    title: { absolute: c.meta.title },
    description: c.meta.description,
    alternates: { ...pageAlternates(locale, "data-partners"), types: { "text/markdown": locale === routing.defaultLocale ? "/data-partners.md" : `/${locale}/data-partners.md` } },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: localizedUrl(locale, "/data-partners"),
      locale: OG_LOCALE[locale] ?? "en_US",
      title: c.meta.title,
      description: c.meta.description,
      ...social.openGraph,
    },
    twitter: { card: "summary_large_image", title: c.meta.title, description: c.meta.description, ...social.twitter },
  };
}

export default async function DataPartnersPage({ params, searchParams }: { params: Params; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const c = dpCopy(locale);
  const url = localizedUrl(locale, "/data-partners");
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: c.meta.title,
      description: c.meta.description,
      inLanguage: locale,
      dateModified: PAGE_UPDATED,
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
      author: founderJsonLd(),
      publisher: { "@id": `${SITE_URL}/#organization` },
      breadcrumb: { "@id": `${url}#breadcrumb` },
    },
    // SOJI Studio only; the partner is never named in structured data beyond the one FAQ answer on the page.
    organizationJsonLd(),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE_NAME, item: localizedUrl(locale) },
        { "@type": "ListItem", position: 2, name: "Data Partners", item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      inLanguage: locale,
      mainEntity: c.faq.items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} />
      <DataPartnersLanding locale={locale} src={srcFromParams(sp)} refSlug={cleanRef(sp.src)} turnstileKey={dpTurnstileSiteKey()} />
    </>
  );
}
