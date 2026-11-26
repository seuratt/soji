import { describe, expect, it } from "vitest";
import { campaignEventPath, classifySource } from "./page-hit";

const own = "hiring.sojistudio.com";

describe("classifySource", () => {
  it("counts e-mail links as email, whatever the referrer", () => {
    expect(classifySource("mail.google.com", "email", own)).toBe("email");
    expect(classifySource(null, "email", own, "newsletter")).toBe("email");
  });
  it("counts shares as share:<network>, also without a referrer (WhatsApp app)", () => {
    expect(classifySource(null, "share", own, "whatsapp")).toBe("share:whatsapp");
    expect(classifySource("l.facebook.com", "share", own, "facebook")).toBe("share:facebook");
    expect(classifySource(null, "share", own, "copy")).toBe("share:copy");
    expect(classifySource(null, "share", own, "evil<script>")).toBe("share");
    expect(classifySource(null, "share", own)).toBe("share");
  });
  it("counts job-aggregator links per aggregator", () => {
    expect(classifySource("jooble.org", "aggregator", own, "jooble")).toBe("agg:jooble");
    expect(classifySource(null, "aggregator", own, "other")).toBe("aggregator");
    expect("agg:jobrapido".length).toBeLessThanOrEqual(16);
  });
  it("keeps the AI, search and social classes", () => {
    expect(classifySource("chatgpt.com", null, own)).toBe("ai");
    expect(classifySource("www.perplexity.ai", null, own)).toBe("ai");
    expect(classifySource("gemini.google.com", null, own)).toBe("ai");
    expect(classifySource("claude.ai", null, own)).toBe("ai");
    expect(classifySource("www.google.com", null, own)).toBe("organic");
    expect(classifySource("wa.me", null, own)).toBe("social");
    expect(classifySource(null, null, own)).toBe("direct");
  });
  it("every class fits the 16-character source column", () => {
    for (const n of ["whatsapp", "linkedin", "x", "facebook", "telegram", "copy"]) expect(classifySource(null, "share", own, n).length).toBeLessThanOrEqual(16);
  });
});

describe("campaignEventPath", () => {
  it("records source, campaign and content of a tagged landing", () => {
    expect(campaignEventPath({ source: "newsletter", campaign: "carta-01", content: "app-cta" })).toBe("event/utm/newsletter/carta-01/app-cta");
    expect(campaignEventPath({ source: "newsletter", campaign: "weekly-digest", content: "" })).toBe("event/utm/newsletter/weekly-digest/-");
  });
  it("needs a campaign and cleans every part", () => {
    expect(campaignEventPath({ source: "newsletter", campaign: "", content: "x" })).toBeNull();
    expect(campaignEventPath({ source: "News Letter", campaign: "Carta 01!", content: "App CTA" })).toBe("event/utm/news-letter/carta-01/app-cta");
    expect(campaignEventPath({ source: "a".repeat(200), campaign: "b".repeat(200), content: "c".repeat(200) })!.length).toBeLessThanOrEqual(191);
  });
});
