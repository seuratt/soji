import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";
import { cvLocale } from "@/lib/cv/constants";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  // CV Review texts exist in EN/PT/ES; the other site languages show the English text for that product.
  const cv = (await import(`../messages/cv/${cvLocale(locale)}.json`)).default;

  return {
    locale,
    messages: { ...(await import(`../messages/${locale}.json`)).default, ...cv },
  };
});
