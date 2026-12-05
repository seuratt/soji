import { describe, expect, it } from "vitest";
import { geoHubEntries } from "@/lib/sitemap-data";

describe("sitemap: Worldwide hubs", () => {
  const env = {} as NodeJS.ProcessEnv;
  it("lists indexable hubs and the A–Z pages in EN/PT/ES only (Pedro 2026-12-05)", () => {
    const e = geoHubEntries([{ code: "PT", n: 20_000 }, { code: "LU", n: 3 }, { code: "VA", n: 50_000 }], { lisbon: { n: 7_000, ids: [] }, porto: { n: 2, ids: [] } }, env);
    const urls = e.map((x) => x.url);
    expect(urls).toContain("https://hiring.sojistudio.com/jobs/worldwide/country/portugal");
    expect(urls).toContain("https://hiring.sojistudio.com/pt/jobs/worldwide/city/lisbon");
    expect(urls).toContain("https://hiring.sojistudio.com/es/jobs/worldwide/countries");
    expect(urls.some((u) => /\/(fr|de|it|hi)\//.test(u))).toBe(false);
    expect(urls).toContain("https://hiring.sojistudio.com/jobs/worldwide/cities");
    expect(urls.some((u) => /luxembourg|vatican|\/porto$/.test(u))).toBe(false);
    expect(e).toHaveLength(4 * 3);
    expect(Object.keys(e[0].alternates!.languages!)).toEqual(["en", "pt", "es", "x-default"]);
  });
  it("nothing without snapshot numbers", () => {
    expect(geoHubEntries([], {}, env)).toEqual([]);
  });
});
