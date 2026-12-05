import { describe, expect, it } from "vitest";
import { geoHubEntries } from "@/lib/sitemap-data";
import { LIVE_LOCALES } from "@/i18n/config";

describe("sitemap: Worldwide hubs", () => {
  const env = {} as NodeJS.ProcessEnv;
  it("lists indexable hubs and the A–Z pages in every live locale", () => {
    const e = geoHubEntries([{ code: "PT", n: 20_000 }, { code: "LU", n: 3 }, { code: "VA", n: 50_000 }], { lisbon: { n: 7_000, ids: [] }, porto: { n: 2, ids: [] } }, env);
    const urls = e.map((x) => x.url);
    expect(urls).toContain("https://hiring.sojistudio.com/jobs/worldwide/country/portugal");
    expect(urls).toContain("https://hiring.sojistudio.com/pt/jobs/worldwide/city/lisbon");
    expect(urls).toContain("https://hiring.sojistudio.com/hi/jobs/worldwide/countries");
    expect(urls).toContain("https://hiring.sojistudio.com/jobs/worldwide/cities");
    expect(urls.some((u) => /luxembourg|vatican|\/porto$/.test(u))).toBe(false);
    expect(e).toHaveLength(4 * LIVE_LOCALES.length);
  });
  it("nothing without snapshot numbers", () => {
    expect(geoHubEntries([], {}, env)).toEqual([]);
  });
});
