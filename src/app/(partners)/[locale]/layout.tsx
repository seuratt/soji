import type { Metadata } from "next";
import { Inter, Instrument_Serif, Noto_Sans_Devanagari } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { AnalyticsScripts } from "@/components/analytics-scripts";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { PageHitBeacon } from "@/components/page-hit-beacon";
import { SITE_URL } from "@/lib/site";
import "../../globals.css";

/**
 * Root layout of the B2B /data-partners page (brief micro1-empresas §12): its own minimal chrome, none of the job site's
 * header, footer, menus, newsletter pop-up or apply prompt. Only consent, analytics and the page-hit counter are shared.
 */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Instrument_Serif({ weight: "400", style: "italic", subsets: ["latin"], variable: "--font-dp-serif" });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], display: "swap", preload: false });

export function generateStaticParams() {
  return [];
}

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
};

export default async function PartnersLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const all = (await getMessages()) as Record<string, unknown>;
  return (
    <html lang={locale} className={`${inter.variable} ${serif.variable} ${devanagari.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="theme-dark min-h-full bg-[#0d0e14]">
        <PageHitBeacon />
        <AnalyticsScripts />
        <NextIntlClientProvider messages={{ cookies: all.cookies } as never}>
          {children}
          <CookieConsentBanner />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
