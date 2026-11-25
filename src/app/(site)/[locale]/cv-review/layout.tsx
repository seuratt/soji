import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

/**
 * The CV Review flow reads its whole text set in the browser; the site layout only sends the shared part (src/i18n/client-messages.ts).
 * The locale is passed explicitly: without it next-intl falls back to request headers, which breaks the static pages under
 * /cv-review (method, refund) with DYNAMIC_SERVER_USAGE (500 in production).
 */
export default async function CvReviewLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <NextIntlClientProvider messages={await getMessages({ locale })}>{children}</NextIntlClientProvider>;
}
