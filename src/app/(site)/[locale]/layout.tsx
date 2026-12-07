import type { Metadata } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { siteClientMessages } from "@/i18n/client-messages";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Announcements } from "@/components/announcements";
import { SiteHeader } from "@/components/site-header";
import { SiteChrome } from "@/components/chrome-gate";
import { SiteFooter } from "@/components/site-footer";
import { Particles } from "@/components/particles";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { NewsletterPopup } from "@/components/newsletter-popup";
import { AnalyticsScripts } from "@/components/analytics-scripts";
import { PageHitBeacon } from "@/components/page-hit-beacon";
import { ApplyPrompt } from "@/components/apply-prompt";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import { getCvSettings } from "@/lib/cv/settings";
import { getAcademySettings } from "@/lib/academy/settings";
import { getTechSettings } from "@/lib/tech-jobs/settings";
import { worldEnabled } from "@/lib/world/db";
import { worldNavLabel } from "@/lib/world/copy";
import { worldNavData } from "@/lib/world/geo-hubs";
import { socialImages } from "@/lib/seo";
import { readPublicLaunch } from "@/lib/app/settings";
import { appLinks, launchCopy } from "@/lib/pro/launch";
import "../../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Hindi (Devanagari). Not preloaded: the browser only downloads it when Devanagari text is on the page.
const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
});

// No pages are pre-rendered at build time (they need the database). With `dynamicParams` they are
// rendered on first request and then cached/revalidated (ISR), so the build never touches the DB.
export function generateStaticParams() {
  return [];
}

export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  const social = socialImages();
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `SOJI — ${t("title")}`,
      template: "%s — SOJI",
    },
    description: t("subtitle"),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: `SOJI — ${t("title")}`,
      description: t("subtitle"),
      locale,
      ...social.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: `SOJI — ${t("title")}`,
      description: t("subtitle"),
      ...social.twitter,
    },
    robots: {
      index: true,
      follow: true,
      // Let search and AI answers quote and preview pages in full.
      googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const cvEnabled = (await getCvSettings()).enabled;
  // The Academy gets a menu link only once it is open to the public (an admin reaches it by URL while it is off).
  const academyOpen = (await getAcademySettings()).enabled;
  const techOpen = (await getTechSettings()).publicOn;
  // Public launch of SOJI Pro (app_public_launch + App on): the header advertises the App sign-up. Off: the header is unchanged
  // (the prop is left out entirely, so not even the serialised props change).
  const launchLinks = appLinks(locale, "menu");
  const launch = (await readPublicLaunch()) ? { ...launchCopy(locale).header, signupHref: launchLinks.signup, loginHref: launchLinks.login } : undefined;
  // Header "Worldwide" dropdown (switch world_geo_hubs): lists from the snapshots, cached in memory, never a query per request.
  const tn = await getTranslations({ locale, namespace: "nav" });
  const worldMenu = worldEnabled()
    ? await worldNavData(locale, { countries: tn("worldCountries"), cities: tn("worldCities"), allCountries: tn("worldAllCountries"), allCities: tn("worldAllCities"), yourCountry: tn("worldYourCountry"), toggle: tn("worldMenuToggle") }, tn("worldAllJobs")).catch(() => undefined)
    : undefined;

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${devanagari.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="theme-dark relative min-h-full flex flex-col bg-paper text-text">
          <PageHitBeacon />
          <AnalyticsScripts />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${SITE_URL}/#organization`,
              name: SITE_NAME,
              url: SITE_URL,
              logo: `${SITE_URL}/logos/soji-icon-512.png`,
            }),
          }}
        />
        <NextIntlClientProvider messages={siteClientMessages(await getMessages())}>
          <Particles />
          <div className="relative z-10 flex min-h-full flex-1 flex-col">
            <SiteChrome>
              <Announcements locale={locale} launch={Boolean(launch)} />
              <SiteHeader techLabel={techOpen ? "Tech & Startups" : undefined} worldLabel={worldEnabled() ? worldNavLabel(locale) : undefined} {...(launch ? { launch } : {})} {...(worldMenu ? { worldMenu } : {})} />
            </SiteChrome>
            <main className="flex-1">{children}</main>
            <SiteChrome>
              <SiteFooter />
            </SiteChrome>
          </div>
          <CookieConsentBanner />
          <SiteChrome>
            <NewsletterPopup cvEnabled={cvEnabled} academyEnabled={academyOpen} />
            <ApplyPrompt cvEnabled={cvEnabled} />
          </SiteChrome>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
