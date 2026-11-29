import { marked } from "marked";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site";

/** Path of a page for a locale ("" = home). Default locale has no prefix. */
export function localizedPath(locale: string, path = "") {
  const clean = path.replace(/^\/+|\/+$/g, "");
  if (locale === routing.defaultLocale) return clean ? `/${clean}` : "/";
  return clean ? `/${locale}/${clean}` : `/${locale}`;
}

export function localizedUrl(locale: string, path = "") {
  return `${SITE_URL}${localizedPath(locale, path)}`;
}

/** `alternates` metadata: self-canonical + hreflang for every locale + x-default. */
export function pageAlternates(locale: string, path = "") {
  return {
    canonical: localizedPath(locale, path),
    languages: hreflangMap((l) => localizedPath(l, path)),
  };
}

/**
 * `alternates` for a page that may be noindex (QA final F-16): an indexed page gets canonical + hreflang; a noindex page keeps
 * its self-canonical but lists no hreflang, since alternates pointing at pages kept out of the index only send mixed signals.
 * One rule for every page type (hubs, pay, can-i-apply, platforms, reports, apply pages, closed jobs).
 */
export function indexAlternates(locale: string, path: string, indexable: boolean) {
  return indexable ? pageAlternates(locale, path) : { canonical: localizedPath(locale, path) };
}

/** Absolute hreflang map for the XML sitemap. */
export function sitemapLanguages(path = "") {
  return hreflangMap((l) => localizedUrl(l, path));
}

function hreflangMap(build: (locale: string) => string) {
  return {
    ...Object.fromEntries(routing.locales.map((l) => [l, build(l)])),
    "x-default": build(routing.defaultLocale),
  };
}

/** Serialize JSON-LD safely for inline <script> (no `</script>` break-out). */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Markdown → HTML for structured data (Google expects HTML in JobPosting.description). */
export function markdownToHtml(markdown: string) {
  return marked.parse(markdown, { async: false, gfm: true }) as string;
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** Social-card metadata (Open Graph + Twitter images) served by /og/page. */
export function socialImages(title?: string, tag?: string, foot?: string) {
  const query = new URLSearchParams();
  if (title) query.set("title", title);
  if (tag) query.set("tag", tag);
  if (foot) query.set("foot", foot);
  const url = `${SITE_URL}/og/page${query.size ? `?${query}` : ""}`;
  return {
    openGraph: { images: [{ url, width: 1200, height: 630, alt: title ?? "SOJI" }] },
    twitter: { images: [url] },
  };
}

/**
 * JobPosting.validThrough: the platform deadline when there is one; otherwise two weeks ahead, because open
 * roles are re-checked daily and archived (noindex) as soon as they close.
 */
export function jobValidThrough(expiresAt: Date | null | undefined) {
  return (expiresAt ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)).toISOString();
}
