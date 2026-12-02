import { describe, expect, it } from "vitest";
import { inCountry, VISA_HUB_LOCALES, visaCopy, visaCountryFromSlug, visaCountrySlug, visaHubContent, visaHubPath } from "./visa-copy";
import { worldCopy } from "./copy";
import { worldWhere } from "./queries";

const facts = { total: 17, areas: [{ area: "engineering", n: 9 }, { area: "other", n: 5 }, { area: "data", n: 3 }], updatedAt: new Date("2026-11-28T10:00:00Z") };
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("visa sponsorship hubs (SEO-22)", () => {
  it("uses the English country name as the slug, both ways", () => {
    expect(visaCountrySlug("GB")).toBe("united-kingdom");
    expect(visaCountrySlug("US")).toBe("united-states");
    expect(visaHubPath("DE")).toBe("/jobs/worldwide/visa-sponsorship/germany");
    for (const code of ["GB", "US", "DE", "SG", "AE", "PT", "ES", "CA"]) expect(visaCountryFromSlug(visaCountrySlug(code))).toBe(code);
    expect(visaCountryFromSlug("atlantis")).toBeNull();
  });

  it("titles follow the searched form (plan §2.2) with the article each language needs", () => {
    expect(visaHubContent("en", "GB", facts, worldCopy("en").areas).title).toBe("Visa sponsorship jobs in the United Kingdom for foreigners");
    expect(visaHubContent("pt", "GB", facts, worldCopy("pt").areas).title).toBe("Vagas com visto no Reino Unido para estrangeiros");
    expect(visaHubContent("es", "GB", facts, worldCopy("es").areas).title).toBe("Trabajos con visa en Reino Unido para extranjeros");
    expect(visaHubContent("pt", "PT", facts, worldCopy("pt").areas).title).toBe("Vagas com visto em Portugal para estrangeiros");
    expect(inCountry("US", "de")).toBe("in den USA");
    expect(inCountry("FR", "fr")).toBe("en France");
    expect(inCountry("DE", "hi")).toMatch(/में$/);
  });

  it("answers in 40–60 words with the hub's own numbers, areas (never 'other') and date", () => {
    for (const locale of ["en", "pt", "es"]) {
      const c = visaHubContent(locale, "DE", facts, worldCopy(locale).areas);
      expect(words(c.answer)).toBeGreaterThanOrEqual(40);
      expect(words(c.answer)).toBeLessThanOrEqual(60);
      expect(c.answer).toContain("17");
      expect(c.answer).not.toMatch(/\b(Other|Outras|Otras)\b/);
    }
    expect(visaHubContent("en", "DE", facts, worldCopy("en").areas).answer).toContain("Engineering and Data & AI");
    expect(visaHubContent("en", "DE", facts, worldCopy("en").areas).answer).toContain("November 28, 2026");
    expect(visaHubContent("en", "DE", { ...facts, areas: [{ area: "other", n: 3 }] }, worldCopy("en").areas).answer).toContain("various fields");
  });

  it("FAQ starts with the honesty answer and exists in all 7 languages", () => {
    const faq = visaHubContent("en", "US", facts, worldCopy("en").areas).faq;
    expect(faq[0]).toEqual({ q: "Do these jobs really sponsor visas?", a: "SOJI shows roles whose posting says so; confirm with the employer before you apply or plan a move." });
    for (const l of VISA_HUB_LOCALES) {
      const c = visaHubContent(l, "US", facts, worldCopy(l).areas);
      expect(c.faq).toHaveLength(3);
      expect(c.title.length).toBeGreaterThan(10);
      expect(visaCopy(l).badge).toBeTruthy();
    }
    // FR/DE/IT/HI area names come from the visa copy, not the English fallback.
    expect(visaHubContent("de", "US", facts, worldCopy("de").areas).answer).toContain("Daten & KI");
  });

  it("filters the list on visa=yes", () => {
    expect(worldWhere({ q: "", visa: "yes" })).toMatchObject({ closedAt: null, visa: "yes" });
    expect(worldWhere({ q: "" })).not.toHaveProperty("visa");
  });

  it("hubs are written and indexed in all 7 live locales (lead decision 2026-11-29)", async () => {
    expect([...VISA_HUB_LOCALES]).toEqual(["en", "pt", "es", "fr", "de", "it", "hi"]);
    const { formatWorldSalary } = await import("./filter-copy");
    expect(formatWorldSalary(60000, 80000, "EUR", "year", "de")).toMatch(/ \/ Jahr$/);
    expect(formatWorldSalary(30, 30, "USD", "hour", "fr")).toMatch(/ \/ heure$/);
  });
});
