import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { ScamChecker } from "@/components/tools/scam-checker";
import { toolsCopy } from "@/lib/tools/copy";
import { breadcrumbJsonLd, jsonLdString, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";

type Params = Promise<{ locale: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = toolsCopy(locale).scam;
  const social = socialImages(c.title, c.eyebrow);
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    alternates: pageAlternates(locale, "tools/scam-check"),
    openGraph: { title: c.metaTitle, description: c.metaDescription, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.metaTitle, ...social.twitter },
  };
}

/** Public suspicious-offer checker (spec 2026-11-18 §1). The check runs in the browser; nothing is sent. */
export default async function ScamCheckPage({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = toolsCopy(locale);
  const c = t.scam;
  const jsonLd = [
    breadcrumbJsonLd([
      { name: "SOJI", url: localizedUrl(locale) },
      { name: t.hub.eyebrow, url: localizedUrl(locale, "/tools") },
      { name: c.eyebrow, url: localizedUrl(locale, "/tools/scam-check") },
    ]),
    { "@context": "https://schema.org", "@type": "WebApplication", name: c.title, url: localizedUrl(locale, "/tools/scam-check"), applicationCategory: "SecurityApplication", operatingSystem: "Web", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } },
  ];
  return (
    <Container className="max-w-3xl py-14 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <p className="text-sm font-medium text-accent-strong">{c.eyebrow}</p>
      <h1 className="mt-3 text-[clamp(30px,5vw,48px)] leading-[1.08] font-semibold tracking-[-0.035em] text-balance">
        {c.title} <span className="text-text-muted">{c.titleSerif}</span>
      </h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-text-muted">{c.intro}</p>
      <div className="mt-8">
        <ScamChecker c={c} />
      </div>
    </Container>
  );
}
