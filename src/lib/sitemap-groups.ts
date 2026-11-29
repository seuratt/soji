import type { SitemapEntry } from "./sitemap-data";

const LOCALE_RE = /^\/(pt|es|fr|de|it|hi)(?=\/|$)/;
const SITE_ORIGIN = "https://hiring.sojistudio.com";

/** The sitemap group of a URL: what kind of page it is and its language, e.g. "jobs-pt". Splitting lets Search Console report indexing per group. */
export function groupOf(url: string): string {
  const path = new URL(url).pathname;
  const locale = path.match(LOCALE_RE)?.[1] ?? "en";
  const rest = path.replace(LOCALE_RE, "") || "/";
  let kind = "pages";
  if (/^\/jobs\/tech-startups\/[^/]+$/.test(rest)) kind = "tech";
  else if (/^\/jobs\/worldwide\/visa-sponsorship\//.test(rest)) kind = "visa";
  else if (/^\/pay\/[^/]+$/.test(rest)) kind = "pay";
  else if (/^\/tools\/can-i-apply(\/|$)/.test(rest)) kind = "apply";
  else if (/^\/glossary(\/[^/]+)?$/.test(rest)) kind = "glossary";
  else if (/^\/reports(\/|$)/.test(rest)) kind = "reports";
  else if (/^\/platforms\/[^/]+$/.test(rest)) kind = "platforms";
  else if (/^\/compare\/[^/]+$/.test(rest)) kind = "compare";
  else if (/^\/jobs\/[^/]+$/.test(rest) && !/^\/jobs\/(new|search|tech-startups|worldwide)$/.test(rest)) kind = "jobs";
  else if (/^\/blog\/category\//.test(rest) || /^\/jobs\//.test(rest)) kind = "lists";
  else if (/^\/blog\/[^/]+$/.test(rest)) kind = "blog";
  return `${kind}-${locale}`;
}

export function groupEntries(entries: SitemapEntry[]): Map<string, SitemapEntry[]> {
  const groups = new Map<string, SitemapEntry[]>();
  for (const e of entries) {
    const g = groupOf(e.url);
    groups.set(g, [...(groups.get(g) ?? []), e]);
  }
  return new Map([...groups.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const iso = (d: Date | string | undefined) => (d ? (d instanceof Date ? d : new Date(d)).toISOString() : undefined);

export function renderUrlset(entries: SitemapEntry[]): string {
  const rows = entries.map((e) => {
    const alts = Object.entries(e.alternates?.languages ?? {})
      .map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${esc(lang)}" href="${esc(String(href))}" />`)
      .join("\n");
    const lastmod = iso(e.lastModified);
    return [
      "<url>",
      `<loc>${esc(e.url)}</loc>`,
      alts,
      lastmod ? `<lastmod>${lastmod}</lastmod>` : "",
      e.changeFrequency ? `<changefreq>${e.changeFrequency}</changefreq>` : "",
      e.priority !== undefined ? `<priority>${e.priority}</priority>` : "",
      "</url>",
    ]
      .filter(Boolean)
      .join("\n");
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join("\n")}\n</urlset>\n`;
}

/** `extra`: more child sitemaps by name (Worldwide Jobs files, read straight from their own database). */
export function renderIndex(groups: Map<string, SitemapEntry[]>, origin = SITE_ORIGIN, extra: string[] = []): string {
  const rows = [...groups.entries()].map(([name, entries]) => {
    const times = entries.map((e) => (e.lastModified ? new Date(e.lastModified).getTime() : 0)).filter(Boolean);
    const last = times.length ? new Date(Math.max(...times)).toISOString() : "";
    return `<sitemap>\n<loc>${esc(`${origin}/sitemaps/${name}.xml`)}</loc>${last ? `\n<lastmod>${last}</lastmod>` : ""}\n</sitemap>`;
  });
  for (const name of extra) rows.push(`<sitemap>\n<loc>${esc(`${origin}/sitemaps/${name}.xml`)}</loc>\n</sitemap>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</sitemapindex>\n`;
}

/** Group names are lowercase kind-locale only: anything else is not one of ours. */
export const GROUP_NAME_RE = /^(jobs|blog|lists|pages|tech|visa|pay|glossary|reports|apply|platforms|compare)-(en|pt|es|fr|de|it|hi)$/;
/** Worldwide Jobs role pages: world-1, world-2… (40 000 URLs each). */
export const WORLD_FILE_RE = /^world-([1-9]\d{0,2})$/;
