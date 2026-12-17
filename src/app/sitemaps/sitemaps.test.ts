import { describe, expect, it, vi } from "vitest";
import { LIVE_LOCALES } from "@/i18n/config";
import { localizedUrl } from "@/lib/seo";
import type { SitemapEntry } from "@/lib/sitemap-data";

/** One path of every page type the sitemap lists (the D5 bug: a group name the child route did not accept answered 404). */
const PATHS = [
  "", "jobs", "jobs/legal-expert", "blog/some-post", "blog/category/safety", "jobs/category/law", "jobs/role/nurses", "jobs/country/portugal",
  "jobs/tech-startups", "jobs/tech-startups/some-role", "jobs/tech-startups/city/london", "jobs/worldwide", "jobs/worldwide/visa-sponsorship/germany",
  "pay/india", "pay-index", "glossary", "glossary/rlhf", "reports", "reports/ai-training-pay/2026-11", "tools/can-i-apply", "tools/can-i-apply/india",
  "tools/compare-platforms", "platforms", "platforms/mercor", "compare/mercor-vs-micro1", "tools/scam-check",
];
const ENTRIES: SitemapEntry[] = PATHS.flatMap((p) => LIVE_LOCALES.map((l) => ({ url: localizedUrl(l, p) })));

vi.mock("@/lib/sitemap-data", () => ({ getSitemapEntries: async () => ENTRIES }));
vi.mock("@/lib/world/db", () => ({ worldEnabled: () => false }));
vi.mock("@/lib/world/queries", () => ({ worldSitemapFiles: async () => 0, worldSitemapPage: async () => [] }));

describe("sitemap index and children", () => {
  it("every child sitemap the index lists answers 200 and holds its URLs", async () => {
    const { GET: index } = await import("../sitemap.xml/route");
    const { GET: child } = await import("./[name]/route");
    const xml = await (await index()).text();
    const names = [...xml.matchAll(/\/sitemaps\/([a-z-]+)\.xml/g)].map((m) => m[1]);
    // Every kind appears in every live locale.
    for (const kind of ["jobs", "blog", "lists", "pages", "tech", "visa", "pay", "glossary", "reports", "apply", "platforms", "compare"]) {
      for (const l of LIVE_LOCALES) expect(names, `${kind}-${l}`).toContain(`${kind}-${l}`);
    }
    let urls = 0;
    for (const name of names) {
      const res = await child(new Request(`https://x/sitemaps/${name}.xml`), { params: Promise.resolve({ name: `${name}.xml` }) });
      expect(res.status, name).toBe(200);
      urls += [...(await res.text()).matchAll(/<loc>/g)].length;
    }
    // The Data Partners file (indexable since the 2026-12-17 SEO audit) holds its 7 language URLs on top of the site's entries.
    expect(names).toContain("partners");
    const { partnersSitemapEntries } = await import("@/lib/data-partners/sitemap");
    expect(urls).toBe(ENTRIES.length + partnersSitemapEntries().length);
  });
});
