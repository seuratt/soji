import { describe, expect, it } from "vitest";
import { GROUP_NAME_RE, groupEntries, groupOf, renderIndex, renderUrlset } from "./sitemap-groups";
import type { SitemapEntry } from "./sitemap-data";

const B = "https://hiring.sojistudio.com";
const e = (path: string, extra: Partial<SitemapEntry> = {}): SitemapEntry => ({ url: `${B}${path}`, ...extra });

describe("sitemap groups", () => {
  it("sorts a URL into kind and language", () => {
    expect(groupOf(`${B}/jobs/legal-expert`)).toBe("jobs-en");
    expect(groupOf(`${B}/pt/jobs/legal-expert`)).toBe("jobs-pt");
    expect(groupOf(`${B}/hi/jobs/legal-expert`)).toBe("jobs-hi");
    expect(groupOf(`${B}/blog/some-post`)).toBe("blog-en");
    expect(groupOf(`${B}/de/blog/some-post`)).toBe("blog-de");
    expect(groupOf(`${B}/blog/category/safety`)).toBe("lists-en");
    expect(groupOf(`${B}/es/jobs/category/law`)).toBe("lists-es");
    expect(groupOf(`${B}/jobs/country/portugal`)).toBe("lists-en");
    expect(groupOf(`${B}/jobs/new`)).toBe("lists-en");
    expect(groupOf(`${B}/jobs`)).toBe("pages-en");
    expect(groupOf(`${B}/fr`)).toBe("pages-fr");
    expect(groupOf(`${B}/it/pay-index`)).toBe("pages-it");
    expect(groupOf(`${B}/freelance-calculator/portugal`)).toBe("pages-en");
    expect(groupOf(`${B}/jobs/worldwide/visa-sponsorship/united-kingdom`)).toBe("visa-en");
    expect(groupOf(`${B}/tools/can-i-apply`)).toBe("apply-en");
    expect(groupOf(`${B}/de/tools/can-i-apply/india`)).toBe("apply-de");
    expect(groupOf(`${B}/tools/task-rate`)).toBe("pages-en");
    expect(groupOf(`${B}/pt/jobs/worldwide/visa-sponsorship/germany`)).toBe("visa-pt");
  });

  it("keeps every URL exactly once across the groups", () => {
    const all = ["/", "/jobs", "/jobs/a", "/pt/jobs/a", "/blog/p", "/pt/blog/p", "/jobs/category/x", "/about", "/hi/about"].map((p) => e(p));
    const groups = groupEntries(all);
    const back = [...groups.values()].flat().map((x) => x.url).sort();
    expect(back).toEqual(all.map((x) => x.url).sort());
  });

  it("writes the same XML shape as before: loc, hreflang links, lastmod, changefreq, priority", () => {
    const xml = renderUrlset([
      e("/jobs/a&b", { lastModified: new Date("2026-11-01T10:00:00Z"), changeFrequency: "daily", priority: 0.9, alternates: { languages: { en: `${B}/jobs/a&b`, pt: `${B}/pt/jobs/a&b` } } }),
    ]);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">');
    expect(xml).toContain(`<loc>${B}/jobs/a&amp;b</loc>`);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="pt" href="${B}/pt/jobs/a&amp;b" />`);
    expect(xml).toContain("<lastmod>2026-11-01T10:00:00.000Z</lastmod>");
    expect(xml).toContain("<changefreq>daily</changefreq>");
    expect(xml).toContain("<priority>0.9</priority>");
    expect(renderUrlset([e("/about")])).not.toContain("<lastmod>");
  });

  it("builds an index that points at each child with the newest lastmod", () => {
    const groups = groupEntries([
      e("/jobs/a", { lastModified: new Date("2026-11-01T00:00:00Z") }),
      e("/jobs/b", { lastModified: new Date("2026-11-03T00:00:00Z") }),
      e("/pt/jobs/a"),
    ]);
    const xml = renderIndex(groups);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain(`<loc>${B}/sitemaps/jobs-en.xml</loc>`);
    expect(xml).toContain("<lastmod>2026-11-03T00:00:00.000Z</lastmod>");
    expect(xml).toContain(`<loc>${B}/sitemaps/jobs-pt.xml</loc>`);
  });

  it("puts platform data pages and comparisons in their own groups (SEO-19/20), every new group being an allowed file name", () => {
    expect(groupOf("https://hiring.sojistudio.com/platforms/mercor")).toBe("platforms-en");
    expect(groupOf("https://hiring.sojistudio.com/pt/compare/mercor-vs-micro1")).toBe("compare-pt");
    expect(groupOf("https://hiring.sojistudio.com/platforms")).toBe("pages-en");
    expect(groupOf("https://hiring.sojistudio.com/tools/compare-platforms")).toBe("pages-en");
    for (const u of ["/platforms/mercor", "/es/compare/mercor-vs-micro1"]) expect(GROUP_NAME_RE.test(groupOf(`https://hiring.sojistudio.com${u}`))).toBe(true);
  });

  it("only accepts our own group names", () => {
    for (const ok of ["jobs-pt", "blog-en", "lists-hi", "pages-de", "visa-es", "pay-fr", "glossary-hi", "reports-en", "apply-it", "platforms-pt", "compare-es"]) expect(GROUP_NAME_RE.test(ok)).toBe(true);
    for (const bad of ["../etc/passwd", "jobs-xx", "jobs", "JOBS-pt", "jobs-pt.xml", "jobs-pt/../x", ""]) expect(GROUP_NAME_RE.test(bad)).toBe(false);
  });
});
