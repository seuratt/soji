/** Every language the content model supports (DB, admin, publish API). */
export const ALL_LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"] as const;
export type Locale = (typeof ALL_LOCALES)[number];

/**
 * Languages visible on the public site (routing, hreflang, sitemap, language switcher).
 * A language is added here ONLY after all its content (UI, every active job, every article) is
 * loaded in the database, so search engines never see pages that are still in English.
 * fr/de/it/hi: live (hi translations loaded and verified Oct 2026).
 */
export const LIVE_LOCALES: readonly Locale[] = ["en", "pt", "es", "fr", "de", "it", "hi"];

export const DEFAULT_LOCALE: Locale = "en";

export function normalizeLocale(value: string | null | undefined): Locale {
  return (ALL_LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : DEFAULT_LOCALE;
}

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "EN",
  pt: "PT",
  es: "ES",
  fr: "FR",
  de: "DE",
  it: "IT",
  hi: "HI",
};

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  pt: "Português",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  hi: "हिन्दी",
};
