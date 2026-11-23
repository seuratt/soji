import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

/** The CV Review flow reads its whole text set in the browser; the site layout only sends the shared part (src/i18n/client-messages.ts). */
export default async function CvReviewLayout({ children }: { children: React.ReactNode }) {
  return <NextIntlClientProvider messages={await getMessages()}>{children}</NextIntlClientProvider>;
}
