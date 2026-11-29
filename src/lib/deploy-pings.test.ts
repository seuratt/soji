import { describe, expect, it, vi } from "vitest";
import { DEPLOY_WAVES, isLiveHost, pingDeployWaves } from "./deploy-pings";
import { indexNowUrls, notifyIndexNow } from "./indexnow";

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

describe("isLiveHost (QA D1 F-8)", () => {
  it("is true only for a production build on the production site database", () => {
    expect(isLiveHost({ NODE_ENV: "production", DATABASE_URL: "mysql://u226701972_soji:pw@127.0.0.1:3306/u226701972_soji" })).toBe(true);
    for (const env of [
      { NODE_ENV: "production", DATABASE_URL: "mysql://root@127.0.0.1:3306/soji_tech_view" },
      { NODE_ENV: "production", DATABASE_URL: "mysql://root@localhost:3306/soji_tech_wd" },
      { NODE_ENV: "production", DATABASE_URL: "mysql://u226701972_soji:pw@127.0.0.1:3306/soji_rehearsal" },
      { NODE_ENV: "development", DATABASE_URL: "mysql://u:p@127.0.0.1:3306/u226701972_soji" },
      { NODE_ENV: "production", DATABASE_URL: "" },
      { NODE_ENV: "production" },
    ]) expect(isLiveHost(env), JSON.stringify(env)).toBe(false);
  });
  it("pingDeployWaves does nothing (and touches no database) off the live host", async () => {
    expect(await pingDeployWaves()).toEqual([]);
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

describe("every IndexNow ping passes the live-host gate", () => {
  it("notifyIndexNow sends nothing from a production build on a local or rehearsal database", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "mysql://root@127.0.0.1:3306/soji_tech_wd");
    await notifyIndexNow(["reports/ai-training-pay/2026-11", "reports"]);
    vi.stubEnv("DATABASE_URL", "mysql://u226701972_soji:pw@127.0.0.1:3306/soji_rehearsal");
    await notifyIndexNow(["jobs/x"]);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("pings the D3 platform and comparison pages, never the noindex tool", () => {
    const d3 = DEPLOY_WAVES.find((w) => w.id === "seo-d3")!;
    const paths = d3.groups.flatMap((g) => g.paths);
    expect(paths).toContain("platforms/mercor");
    expect(paths).toContain("compare/mercor-vs-micro1");
    expect(paths.filter((p) => p.startsWith("compare/"))).toHaveLength(10);
    expect(paths).not.toContain("platforms/toloka");
    expect(paths.some((p) => p.includes("compare-platforms"))).toBe(false);
  });
});
