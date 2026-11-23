import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LIVE_LOCALES } from "./config";

export const routing = defineRouting({
  locales: [...LIVE_LOCALES],
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "as-needed",
  // Each page declares its own hreflang in the HTML head (pageAlternates / cvAlternates) and the sitemap. The middleware's Link header
  // would list all seven languages on every page, which contradicts the CV Review pages (three languages, the rest noindex).
  alternateLinks: false,
});

export type { Locale } from "./config";
