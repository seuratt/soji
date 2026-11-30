import { describe, expect, it } from "vitest";
import { conceptKeywords, conceptRoles, conceptsOf, conceptTitleScore, passesGuard, roleGuards } from "./area-concepts";

describe("area concepts (V9 QA I4)", () => {
  it("recognises functions and the leadership modifier in pt, en and es", () => {
    expect(conceptsOf("Product Designer")).toContain("product_design");
    expect(conceptsOf("Gestão de produto")).toEqual(["product_management"]);
    expect(conceptsOf("Gestión de producto")).toEqual(["product_management"]);
    expect(conceptsOf("Liderança de equipas")).toEqual(["leadership"]);
    expect(conceptsOf("gestão de pessoas")).toEqual(["leadership"]);
    expect(conceptsOf("Desenvolvimento front-end")).toContain("frontend");
    expect(conceptsOf("Cerâmica")).toEqual([]);
  });
  it("'gestão de produto' opens the product role type; leadership opens none (not finance / ops)", () => {
    expect(conceptRoles(["Gestão de produto"])).toEqual(["operations"]);
    expect(conceptRoles(["Liderança", "Gestão de pessoas"])).toEqual([]);
  });
  it("a role type opened only by a concept keeps only titles of that concept", () => {
    const g = roleGuards(["Product Designer", "Gestão de produto", "Liderança"], ["design"]);
    expect(g.has("design")).toBe(false); // chosen by the person: no guard
    expect(passesGuard("operations", "Senior Product Manager", g)).toBe(true);
    expect(passesGuard("operations", "Senior Strategic Finance Manager", g)).toBe(false);
    expect(passesGuard("operations", "Recruiter", g)).toBe(false);
    expect(passesGuard("design", "Anything", g)).toBe(true);
    expect(passesGuard(undefined, "Anything", g)).toBe(true);
  });
  it("a designer with leadership: lead titles of their function score more, finance managers score nothing", () => {
    const me = [{ label: "Product Designer", weight: 40 }, { label: "Liderança de equipas", weight: 18 }];
    expect(conceptTitleScore("Senior Strategic Finance Manager", me)).toBe(0);
    expect(conceptTitleScore("Lead Product Designer", me)).toBe(50);
    expect(conceptTitleScore("Product Designer", me)).toBe(40);
    expect(conceptTitleScore("Engineering Manager", me)).toBe(0);
  });
  it("keywords for the database pre-filter, most specific first, deduplicated and capped", () => {
    const k = conceptKeywords(["Product Designer", "Gestão de produto"], 6);
    expect(k[0]).toBe("product designer");
    expect(k).not.toContain("design");
    expect(k).toHaveLength(6);
    expect(new Set(k).size).toBe(k.length);
    expect(conceptKeywords(["Liderança"])).toEqual([]);
  });
});
