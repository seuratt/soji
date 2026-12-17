import { routing } from "@/i18n/routing";
import { localizedUrl, sitemapLanguages } from "@/lib/seo";
import type { SitemapEntry } from "@/lib/sitemap-data";

/** /sitemaps/partners.xml: the seven /data-partners pages with hreflang. Kept out of /sitemap.xml on purpose. */
export const PARTNERS_UPDATED = new Date("2026-12-17T00:00:00Z");

export function partnersSitemapEntries(): SitemapEntry[] {
  return routing.locales.map((l) => ({
    url: localizedUrl(l, "data-partners"),
    lastModified: PARTNERS_UPDATED,
    changeFrequency: "monthly" as const,
    priority: 0.5,
    alternates: { languages: sitemapLanguages("data-partners") },
  }));
}
