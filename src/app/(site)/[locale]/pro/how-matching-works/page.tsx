import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { ProMatchExplainer } from "@/components/pro/pro-match-explainer";
import { routing } from "@/i18n/routing";
import { appLinks } from "@/lib/pro/launch";
import { countryFromHeaders } from "@/lib/pro/regions";
import { methodCopy } from "@/lib/pro/method-copy";
import { jsonLdString, localizedPath, localizedUrl, pageAlternates, socialImages } from "@/lib/seo";
import { founderJsonLd } from "@/lib/site-entity";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getSiteNumbers } from "@/lib/site-numbers";

/**
 * /pro/how-matching-works (AEO/GEO decisions, Pedro 2026-12-11): the citable explanation of the compatibility score and of
 * where SOJI's job numbers come from. The /pro FAQ links here.
 */
// The demo's default country comes from the visitor's IP (headers), so the page renders per request, like /pro.
export const dynamic = "force-dynamic";

const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], variable: "--font-pro-serif" });
const INTL: Record<string, string> = { en: "en-GB", pt: "pt-PT", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", hi: "hi-IN" };
const PATH = "/pro/how-matching-works";

type Params = Promise<{ locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const c = methodCopy(locale);
  const social = socialImages(c.title, "SOJI Pro");
  return {
    title: { absolute: `${c.title} — SOJI` },
    description: c.description,
    alternates: pageAlternates(locale, PATH.slice(1)),
    openGraph: { type: "article", siteName: SITE_NAME, url: localizedUrl(locale, PATH), title: c.title, description: c.description, ...social.openGraph },
    twitter: { card: "summary_large_image", title: c.title, description: c.description, ...social.twitter },
  };
}

export default async function MethodPage({ params }: { params: Params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const c = methodCopy(locale);
  const intl = INTL[locale] ?? "en-GB";
  const numbers = await getSiteNumbers().catch(() => null);
  const ipCountry = countryFromHeaders(await headers());
  const at = numbers ? new Date(numbers.at) : null;
  const date = at ? new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Lisbon" }).format(at) : null;
  const sources = numbers && date ? c.sources.replace("{date}", date).replace("{total}", new Intl.NumberFormat(intl).format(numbers.total)) : null;
  const links = appLinks(locale, "pro_method");
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "SOJI", item: localizedUrl(locale) },
        { "@type": "ListItem", position: 2, name: "SOJI Pro", item: localizedUrl(locale, "/pro") },
        { "@type": "ListItem", position: 3, name: c.h1, item: localizedUrl(locale, PATH) },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      "@id": `${localizedUrl(locale, PATH)}#article`,
      headline: c.title,
      description: c.description,
      url: localizedUrl(locale, PATH),
      inLanguage: locale,
      datePublished: "2026-12-11",
      dateModified: numbers?.at ?? "2026-12-11",
      author: founderJsonLd(),
      publisher: { "@id": `${SITE_URL}/#organization` },
      about: { "@id": `${localizedUrl(locale, "/pro")}#app` },
    },
  ];

  return (
    <div className={serif.variable}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <section className="pt-20 pb-4 sm:pt-28">
        <Container>
          <a href={localizedPath(locale, "pro")} className="text-sm text-text-muted hover:text-text">← {c.back}</a>
          <h1 className="mt-6 max-w-3xl text-[clamp(32px,4.6vw,56px)] leading-[1.05] font-semibold tracking-[-0.04em] text-balance">{c.h1}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-text-muted">{c.lead}</p>
        </Container>
      </section>
      <ProMatchExplainer locale={locale} signupHref={links.signup} ipCountry={ipCountry} />
      {sources && (
        <section className="pb-24" aria-labelledby="method-sources">
          <Container>
            <h2 id="method-sources" className="text-2xl font-semibold tracking-[-0.02em]">{c.sourcesTitle}</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-text-muted">{sources}</p>
            <a href={links.signup} className="mt-8 inline-flex rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">{c.cta}</a>
          </Container>
        </section>
      )}
    </div>
  );
}
