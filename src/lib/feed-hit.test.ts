import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { clientClass, feedLang } from "./feed-hit";

describe("feed client class", () => {
  it("separates AI crawlers, readers, scripts, browsers and search bots", () => {
    expect(clientClass("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toBe("ai-crawler");
    expect(clientClass("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toBe("ai-crawler");
    expect(clientClass("Mozilla/5.0 (compatible; PerplexityBot/1.0)")).toBe("ai-crawler");
    expect(clientClass("Feedly/1.0 (+http://www.feedly.com/fetcher.html)")).toBe("reader");
    expect(clientClass("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe("search-bot");
    expect(clientClass("python-requests/2.31.0")).toBe("script");
    expect(clientClass("curl/8.4.0")).toBe("script");
    expect(clientClass("axios/1.6.0")).toBe("script");
    expect(clientClass("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15")).toBe("browser");
    expect(clientClass("")).toBe("other");
    expect(clientClass(null)).toBe("other");
  });
  it("keeps the class within the 16 characters of the source column", () => {
    for (const ua of ["GPTBot", "Feedly", "Googlebot", "curl/8", "Mozilla/5.0", "x", ""]) expect(clientClass(ua).length).toBeLessThanOrEqual(16);
  });
  it("only accepts a known language", () => {
    expect(feedLang(new Request("https://x/feed/jobs.json?lang=pt"))).toBe("pt");
    expect(feedLang(new Request("https://x/feed/jobs.json?lang=zz"))).toBe("en");
    expect(feedLang(new Request("https://x/feed/jobs.json"))).toBe("en");
  });
});

describe("feed counter wiring", () => {
  const routes: [string, string][] = [
    ["src/app/feed/jobs.json/route.ts", "jobs.json"],
    ["src/app/feed/jobs.xml/route.ts", "jobs.xml"],
    ["src/app/feed/blog.xml/route.ts", "blog.xml"],
    ["src/app/feed/pay-index.json/route.ts", "pay-index.json"],
    ["src/app/feed/pay-index-chart.svg/route.ts", "pay-index-chart.svg"],
    ["src/app/feed/jobs/[slug]/route.ts", "jobs-md"],
    ["src/app/llms.txt/route.ts", "llms.txt"],
    ["src/app/llms-full.txt/route.ts", "llms-full.txt"],
  ];
  it.each(routes)("%s counts its own feed name", (file, name) => {
    expect(readFileSync(file, "utf8")).toContain(`countFeedRequest(request, "${name}")`);
  });
  it("the visit counter leaves feed rows out of its totals", () => {
    expect(readFileSync("src/lib/page-hit.ts", "utf8")).toContain("NOT LIKE '/feed/%'");
  });
});
