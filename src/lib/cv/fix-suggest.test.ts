import { describe, expect, it } from "vitest";
import { dateChanges, dominantDateStyle, impossibleDates, readDate, summaryVariants, suggestedOrder, weakOpeningFixes, writeDate, yearsOfExperience } from "./fix-suggest";
import type { CvStructure } from "./structure";

const S = (roles: [string, string, string, string][], extra: Partial<CvStructure> = {}): CvStructure => ({
  name: "A", contact: { email: "", phone: "", location: "", links: [] }, headline: "", summary: "", education: [], skills: ["Figma", "Research", "Prototyping", "Python"], languages: [], confidence: "high",
  experience: roles.map(([title, company, start, end]) => ({ title, company, start, end, bullets: [] })),
  ...extra,
});
const NOW = new Date(2026, 10, 2);

describe("dates", () => {
  it("reads dates as written and never guesses", () => {
    expect(readDate("Mar 2021")).toEqual({ year: 2021, month: 3 });
    expect(readDate("03/2021")).toEqual({ year: 2021, month: 3 });
    expect(readDate("Março 2021")).toEqual({ year: 2021, month: 3 });
    expect(readDate("2021")).toEqual({ year: 2021, month: null });
    expect(readDate("Atualmente")).toBe("present");
    expect(readDate("soon")).toBeNull();
  });

  it("writes one consistent style in the language of the CV", () => {
    expect(writeDate(readDate("03/2021"), "month-year", "en")).toBe("Mar 2021");
    expect(writeDate(readDate("03/2021"), "month-year", "pt")).toBe("Mar 2021");
    expect(writeDate(readDate("Dec 2019"), "year", "en")).toBe("2019");
    expect(writeDate("present", "month-year", "pt")).toBe("Atual");
  });

  it("lists only the dates that would change", () => {
    const s = S([["A", "X", "03/2021", "Present"], ["B", "Y", "Jan 2019", "Feb 2021"]]);
    const style = dominantDateStyle(s);
    expect(style).toBe("month-year");
    const c = dateChanges(s, style, "en");
    expect(c.map((x) => `${x.role}.${x.field}:${x.to}`)).toEqual(["0.start:Mar 2021"]);
    expect(dateChanges(S([["A", "X", "Jan 2019", "Present"]]), "month-year", "en")).toEqual([]);
  });

  it("flags impossible ranges for the person to fix", () => {
    expect(impossibleDates(S([["A", "X", "Jan 2022", "Jan 2019"], ["B", "Y", "Jan 2019", "Jan 2022"]]), NOW)).toEqual([0]);
  });
});

describe("summary and order", () => {
  it("builds variants only from the CV's own facts", () => {
    const s = S([["Designer", "Acme", "2018", "2022"], ["Lead", "Globex", "2022", "Present"]]);
    const v = summaryVariants(s, { role: "Product Designer", lang: "en", remote: true }, NOW);
    expect(yearsOfExperience(s, NOW)).toBe(8);
    expect(v.length).toBeGreaterThanOrEqual(2);
    expect(v[0]).toBe("Product Designer with 8+ years of experience, skilled in Figma, Research and Prototyping. Open to remote roles.");
    expect(v.join(" ")).not.toMatch(/Python/);
    expect(summaryVariants(s, { role: "", lang: "en", remote: true }, NOW)).toEqual([]);
  });

  it("speaks Portuguese and Spanish", () => {
    const s = S([["Designer", "Acme", "2018", "Present"]]);
    expect(summaryVariants(s, { role: "Designer de Produto", lang: "pt", remote: false, countryName: "Portugal" }, NOW)[0]).toMatch(/com mais de 8 anos de experiência.*Disponível para vagas em Portugal\.$/);
    expect(summaryVariants(s, { role: "Diseñador", lang: "es", remote: true }, NOW)[0]).toMatch(/Disponible para trabajo remoto\.$/);
  });

  it("puts education first for someone starting out", () => {
    const edu = [{ degree: "BSc", institution: "U", year: "2025" }];
    expect(suggestedOrder(S([["Intern", "X", "2025", "Present"]], { education: edu }), NOW)[1]).toBe("education");
    expect(suggestedOrder(S([["Dev", "X", "2015", "Present"]], { education: edu }), NOW)[1]).toBe("experience");
  });
});

describe("weak openings", () => {
  it("offers real verbs for the rest of the sentence", () => {
    expect(weakOpeningFixes("Responsible for the weekly clinical reports", "en")).toEqual(["Managed the weekly clinical reports", "Led the weekly clinical reports", "Handled the weekly clinical reports"]);
    expect(weakOpeningFixes("Helped with onboarding of new reviewers", "en")[0]).toBe("Supported onboarding of new reviewers");
    expect(weakOpeningFixes("Responsável por relatórios clínicos semanais", "pt")[0]).toBe("Geri relatórios clínicos semanais");
  });
  it("offers nothing when it would read badly, or when the opening is fine", () => {
    expect(weakOpeningFixes("Responsible for managing the weekly reports", "en")).toEqual([]);
    expect(weakOpeningFixes("Led the weekly reports", "en")).toEqual([]);
  });
});
