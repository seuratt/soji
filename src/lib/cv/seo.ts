import { CV_LOCALES } from "./constants";
import { localizedPath, localizedUrl, socialImages } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

/** hreflang only for the languages the product is written in; the other site languages point to English and stay out of the index. */
export function cvAlternates(locale: string, path: string) {
  const live = (CV_LOCALES as readonly string[]).includes(locale);
  return {
    alternates: live
      ? {
          canonical: localizedPath(locale, path),
          languages: { ...Object.fromEntries(CV_LOCALES.map((l) => [l, localizedPath(l, path)])), "x-default": localizedPath("en", path) },
        }
      : { canonical: localizedPath("en", path) },
    robots: live ? undefined : { index: false, follow: true },
  };
}

const OG_LOCALE: Record<string, string> = { en: "en_US", pt: "pt_PT", es: "es_ES" };

/**
 * Open Graph and Twitter cards of a CV page. A page-level `openGraph` replaces the layout's instead of merging with it,
 * so the type, site name, locale and url are repeated here; without this a shared link shows the home page's card.
 */
export function cvSocial(locale: string, path: string, title: string, description: string, tag?: string) {
  const img = socialImages(title, tag, "Free · no account");
  return {
    openGraph: { type: "website" as const, siteName: SITE_NAME, url: localizedUrl(locale, path), title, description, locale: OG_LOCALE[locale] ?? "en_US", ...img.openGraph },
    twitter: { card: "summary_large_image" as const, title, description, ...img.twitter },
  };
}
