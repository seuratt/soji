import { describe, expect, it } from "vitest";
import { DEPLOY_WAVES } from "./deploy-pings";
import { indexNowUrls } from "./indexnow";

describe("deploy pings (SEO-32)", () => {
  it("wave ids are unique and D1 pings the lists only in their indexed languages", () => {
    const ids = DEPLOY_WAVES.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    const d1 = DEPLOY_WAVES.find((w) => w.id === "seo-d1")!;
    const urls = d1.groups.flatMap((g) => indexNowUrls(g.paths, g.locales));
    expect(urls).toContain("https://hiring.sojistudio.com/");
    expect(urls).toContain("https://hiring.sojistudio.com/hi/jobs");
    expect(urls).toContain("https://hiring.sojistudio.com/pt/jobs/worldwide");
    expect(urls).not.toContain("https://hiring.sojistudio.com/fr/jobs/worldwide");
    expect(urls).not.toContain("https://hiring.sojistudio.com/de/jobs/tech-startups");
    expect(new Set(urls).size).toBe(urls.length);
  });
  it("indexNowUrls keeps every live locale by default", () => {
    expect(indexNowUrls(["jobs/new"])).toHaveLength(7);
  });
});

describe("D5 wave", () => {
  it("pings the glossary and the Pay Index in every language", () => {
    const d5 = DEPLOY_WAVES.find((w) => w.id === "seo-d5")!;
    const urls = d5.groups.flatMap((g) => indexNowUrls(g.paths, g.locales));
    expect(urls).toContain("https://hiring.sojistudio.com/glossary/rlhf");
    expect(urls).toContain("https://hiring.sojistudio.com/hi/glossary");
    expect(urls).toHaveLength(14 * 7);
  });
});
