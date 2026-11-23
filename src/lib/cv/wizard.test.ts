import { describe, expect, it } from "vitest";
import { cleanStructure, cvRoleSuggestions, emptyWizard, fieldForTitle, parseWizard, prefsFromWizard } from "./wizard";
import { parseCvStructure } from "./structure";
import * as T from "./__fixtures__/texts";

describe("guided flow state", () => {
  it("drops anything invalid when reading a stored state, and never throws", () => {
    expect(parseWizard(null).step).toBe("score");
    expect(parseWizard("nonsense").roles).toEqual([]);
    const w = parseWizard({ step: "hack", roles: [{ title: "<b>Designer</b>", source: "x" }, { title: "" }, ...Array(5).fill({ title: "Role", source: "cv" })], where: { kind: "country", countries: ["pt", "ZZ", "ES"], city: "Lisbon" }, template: "evil", language: "fr" });
    expect(w.step).toBe("score");
    expect(w.roles.length).toBe(3);
    expect(w.roles[0].title).not.toMatch(/[<>]/);
    expect(w.where.countries).toEqual(["PT", "ES"]);
    expect(w.template).toBeNull();
    expect(w.language).toBe("en");
  });

  it("chooses the area the checker assumes from the role title", () => {
    expect(fieldForTitle("Registered Nurse")).toBe("healthcare");
    expect(fieldForTitle("Product Designer")).toBe("creative_media");
    expect(fieldForTitle("Contabilista")).toBe("finance_accounting");
    expect(fieldForTitle("Astronaut")).toBe("other_expert");
  });

  it("suggests the titles already in the CV", () => {
    const s = cvRoleSuggestions(parseCvStructure(T.CLEAN_EN));
    expect(s.map((x) => x.title)).toEqual(expect.arrayContaining(["Clinical Reviewer", "Staff Nurse"]));
    expect(s.every((x) => x.source === "cv")).toBe(true);
  });

  it("builds the older preferences only when role and place are known", () => {
    const base = emptyWizard("en");
    expect(prefsFromWizard(base, T.CLEAN_EN, null)).toBeNull();
    const w = { ...base, roles: [{ title: "Software Developer", source: "custom" as const }], where: { kind: "remote" as const, countries: [], city: "" } };
    const p = prefsFromWizard(w, T.CLEAN_EN, null);
    expect(p?.countries).toEqual(["WW"]);
    expect(p?.roleTypes).toContain("software_it");
  });

  it("cleans a confirmed CV: plain text, bounded", () => {
    const s = cleanStructure({ name: "A<b>", experience: [{ title: "T".repeat(500), company: "C", start: "2020", end: "2021", bullets: ["x".repeat(900)] }] } as never);
    expect(s.name).not.toMatch(/[<>]/);
    expect(s.experience[0].title.length).toBe(120);
    expect(s.experience[0].bullets[0].length).toBe(400);
  });
});
