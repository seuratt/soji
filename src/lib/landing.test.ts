import { describe, expect, it } from "vitest";
import { landingCookieValue, landingSourceOf, landingTypeOf, parseLandingCookie } from "./landing";
import { landingTable, ratePer100 } from "./landing-conversion";

describe("landingTypeOf", () => {
  it.each([
    ["/", "home"],
    ["/pt", "home"],
    ["/hi/", "home"],
    ["/jobs", "list-ai"],
    ["/es/jobs/page/3", "list-ai"],
    ["/fr/jobs/search?q=law", "list-ai"],
    ["/jobs/new", "list-ai"],
    ["/jobs/tech-startups", "list-tech"],
    ["/jobs/worldwide/country/portugal", "hub"],
    ["/pt/jobs/worldwide/city/lisbon", "hub"],
    ["/jobs/worldwide/countries", "hub"],
    ["/es/jobs/worldwide/cities", "hub"],
    ["/jobs/worldwide/senior-nurse-abc123", "job-world"],
    ["/de/jobs/tech-startups?page=2", "list-tech"],
    ["/jobs/tech-startups/senior-engineer-acme-1a2b", "job-tech"],
    ["/pt/jobs/worldwide", "list-world"],
    ["/it/jobs/worldwide/nurse-berlin-9f", "job-world"],
    ["/jobs/category/legal", "hub"],
    ["/pt/jobs/category/legal/page/2", "hub"],
    ["/jobs/role/ai-trainer", "hub"],
    ["/es/jobs/language/arabic", "hub"],
    ["/jobs/country/brazil", "hub"],
    ["/jobs/company/mercor", "hub"],
    ["/jobs/pay/100", "hub"],
    ["/jobs/medical-expert-mercor-abc", "job-ai"],
    ["/pt/jobs/medical-expert-mercor-abc/apply", "job-ai"],
    ["/blog/is-mercor-legit", "article"],
    ["/es/blog/mercor-vs-micro1", "compare"],
    ["/compare/mercor-vs-micro1", "compare"],
    ["/blog", "other"],
    ["/blog/category/guides", "other"],
    ["/platforms", "platform"],
    ["/pt/platforms/mercor", "platform"],
    ["/tools/scam-check", "tool"],
    ["/pay-index", "tool"],
    ["/hi/cv-review", "tool"],
    ["/about", "other"],
    ["/Jobs/Tech-Startups/", "list-tech"],
    ["/pay/india", "tool"],
    ["/pt/pay/brazil", "tool"],
    ["/reports/ai-training-pay/2026-11", "tool"],
    ["/reports", "tool"],
    ["/glossary", "glossary"],
    ["/es/glossary/rlhf", "glossary"],
    ["/tools/can-i-apply/brazil", "tool"],
    ["/es/tools/compare-platforms", "tool"],
    ["/pt/compare/mercor-vs-micro1", "compare"],
    ["/platforms/mercor", "platform"],
    ["/compare/mercor-vs-micro1", "compare"],
    ["/jobs/tech-startups/city/london", "hub"],
    ["/jobs/worldwide/visa-sponsorship/germany", "hub"],
    ["/jobs/worldwide/visa-sponsorship", "hub"],
  ])("%s → %s", (path, type) => {
    expect(landingTypeOf(path)).toBe(type);
  });
});

describe("landingSourceOf", () => {
  it("search engines are organic, everything else is other", () => {
    expect(landingSourceOf("www.google.com")).toBe("organic");
    expect(landingSourceOf("www.google.com.br")).toBe("organic");
    expect(landingSourceOf("bing.com")).toBe("organic");
    expect(landingSourceOf("duckduckgo.com")).toBe("organic");
    expect(landingSourceOf("chatgpt.com")).toBe("other");
    expect(landingSourceOf("notgoogle.com")).toBe("other");
    expect(landingSourceOf("google.evil.io")).toBe("other");
    expect(landingSourceOf("")).toBe("other");
    expect(landingSourceOf(null)).toBe("other");
    // QA F-1: non-search Google/Bing hosts are not organic search (Gemini is "ai" in the visit counter).
    for (const h of ["gemini.google.com", "news.google.com", "mail.google.com", "docs.google.com", "translate.google.com", "copilot.bing.com", "www.bing.com.evil.io"]) {
      expect(landingSourceOf(h), h).toBe("other");
    }
    expect(landingSourceOf("www.bing.com")).toBe("organic");
    expect(landingSourceOf("search.yahoo.com")).toBe("organic");
  });
});

describe("cookie value", () => {
  it("round-trips and rejects anything unknown", () => {
    expect(landingCookieValue("/pt/jobs/category/legal", "www.google.pt")).toBe("hub.organic");
    expect(parseLandingCookie("hub.organic")).toEqual({ type: "hub", source: "organic" });
    expect(parseLandingCookie("list-world.other")).toEqual({ type: "list-world", source: "other" });
    for (const bad of ["", null, undefined, "hub", "hub.google", "admin.organic", "hub.organic;x", "HUB.organic", "hub.organic.x"]) {
      expect(parseLandingCookie(bad)).toBeNull();
    }
  });
});

describe("landingTable", () => {
  it("groups page views by landing type and sums conversions per event", () => {
    const rows = landingTable(
      [
        { landingType: "hub", event: "apply_world", n: 2 },
        { landingType: "hub", event: "apply_ai", n: 1 },
        { landingType: "job-ai", event: "apply_ai", n: 5 },
        { landingType: "bogus", event: "apply_ai", n: 9 },
        { landingType: "hub", event: "bogus", n: 9 },
      ],
      [
        { path: "/jobs/category/legal", n: 100 },
        { path: "/jobs/role/ai-trainer", n: 50 },
        { path: "/jobs/some-role", n: 40 },
        { path: "/about", n: 7 },
      ],
    );
    expect(rows.map((r) => r.landingType)).toEqual(["job-ai", "hub", "other"]);
    expect(rows[1]).toEqual({ landingType: "hub", visits: 150, events: { apply_world: 2, apply_ai: 1 }, total: 3 });
    expect(ratePer100(3, 150)).toBe(2);
    expect(ratePer100(1, 0)).toBeNull();
  });
});
