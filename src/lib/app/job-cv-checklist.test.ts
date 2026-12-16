import { describe, expect, it } from "vitest";
import { cvChecklist, cvDocText, languagesAsked, skillsAsked, yearsAsked } from "./job-cv-checklist";

describe("job CV checklist (Part 2, rules only)", () => {
  it("reads years asked in several languages", () => {
    expect(yearsAsked("You have 3+ years of experience in B2B sales")).toBe(3);
    expect(yearsAsked("Mínimo de 5 anos de experiência em contabilidade")).toBe(5);
    expect(yearsAsked("Al menos 2 años de experiencia")).toBe(2);
    expect(yearsAsked("We are 20 years old and growing")).toBeNull();
    expect(yearsAsked("Founded 10 years ago")).toBeNull();
  });

  it("finds languages only when the ad asks for a level", () => {
    expect(languagesAsked("Fluent German is required")).toEqual(["de"]);
    expect(languagesAsked("Alemão fluente (C1)")).toEqual(["de"]);
    expect(languagesAsked("Experience with the German market")).toEqual([]);
  });

  it("finds tools as whole words, in the order of the ad", () => {
    expect(skillsAsked({ title: "Product Designer", text: "You use Figma daily and know SQL basics. Jira is a plus." })).toEqual(["Figma", "SQL", "Jira"]);
    expect(skillsAsked({ title: "Chef", text: "Experience in seasonal menus" })).toEqual([]);
    // "Javascript" does not count as Java; "sapphire" is not SAP.
    expect(skillsAsked({ title: "Dev", text: "javascript and sapphire" })).toEqual(["JavaScript"]);
  });

  it("lists only what the CV does not show", () => {
    const cv = { text: cvDocText({ headline: "Product Designer", skills: ["Figma", "Prototyping"], experience: [{ title: "Designer", bullets: ["Shipped a design system"] }] }), languages: ["pt", "en"], months: 30 };
    const items = cvChecklist({ title: "Senior Product Designer", text: "5+ years of experience. Figma, SQL and Jira. Fluent Spanish.", languages: [] }, cv);
    expect(items).toEqual([
      { k: "language", code: "es" },
      { k: "years", years: 5, cvYears: 2 },
      { k: "skill", label: "SQL" },
      { k: "skill", label: "Jira" },
    ]);
  });

  it("is empty when the CV shows everything", () => {
    const cv = { text: "Nurse. Excel. Português nativo, Español fluido.", languages: [], months: 120 };
    expect(cvChecklist({ title: "Enfermeira", text: "3 anos de experiência. Excel. Espanhol fluente.", languages: ["es"] }, cv)).toEqual([]);
  });
});
