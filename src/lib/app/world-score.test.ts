import { describe, expect, it } from "vitest";
import { WORLD_FIT_MIN, dedupeWorld, hasWorldTerms, scoreWorldRow, worldPoints, worldTerms } from "./world-score";

const pedro = {
  profession: "Product Designer",
  secondaryAreas: [
    { label: "Gestão de produto", level: "adv", kind: "free" },
    { label: "Liderança", level: "mid", kind: "free" },
    { label: "Desenvolvimento front-end", level: "mid", kind: "free" },
  ],
};
const t = worldTerms(pedro, ["Figma", "Design Systems", "React"]);
const row = (title: string, description = "") => ({ title, categories: [], translation: { description } });

describe("Worldwide scoring (V9 QA I1)", () => {
  it("profession > areas > skills: the designer's own titles first, PM and front-end next, unrelated roles out", () => {
    const pd = scoreWorldRow(row("Senior Product Designer"), t)!;
    const lead = scoreWorldRow(row("Lead Product Designer"), t)!;
    const pm = scoreWorldRow(row("Senior Product Manager"), t)!;
    const fe = scoreWorldRow(row("Frontend Engineer (React)"), t)!;
    expect(lead).toBeGreaterThan(pd);
    expect(pd).toBeGreaterThan(pm);
    expect(pm).toBeGreaterThan(0);
    expect(fe).toBeGreaterThan(0);
    expect(pd).toBeGreaterThan(fe);
    for (const x of ["Business Development Representative", "Buyer Specialist", "Senior Strategic Finance Manager", "Senior Security Researcher", "Payroll Accountant"])
      expect(scoreWorldRow(row(x), t)).toBeNull();
  });
  it("skills in the summary add points (capped) only to a role already related", () => {
    expect(worldPoints(row("Product Designer", "We use Figma and our Design Systems with React"), t)).toBeGreaterThan(worldPoints(row("Product Designer"), t));
    expect(worldPoints(row("Warehouse Operative", "Figma React Design Systems"), t)).toBe(0);
  });
  it("a profession no concept knows is matched by its own words", () => {
    const n = worldTerms({ profession: "Enfermeira" }, []);
    expect(hasWorldTerms(n)).toBe(true);
    expect(scoreWorldRow(row("Enfermeira de cuidados gerais"), n)).not.toBeNull();
    expect(scoreWorldRow(row("Software Engineer"), n)).toBeNull();
    expect(n.keywords).toContain("enfermeira");
  });
  it("database words come from the profession and areas; skills go to the title/summary words", () => {
    expect(t.keywords).toEqual(expect.arrayContaining(["product designer", "designer"]));
    expect([...t.keywords, ...t.areaKeywords]).toEqual(expect.arrayContaining(["product manager", "frontend"]));
    expect([...t.keywords, ...t.areaKeywords]).not.toContain("design");
    expect(t.skillKeywords).toEqual(["figma", "design systems", "react"]);
  });
  it("nothing to score by → no terms; the threshold and the 0–100 scale", () => {
    expect(hasWorldTerms(worldTerms({}, ["Excel"]))).toBe(false);
    expect(WORLD_FIT_MIN).toBeGreaterThan(10);
    expect(scoreWorldRow(row("Staff Product Designer, Design Systems", "Figma React design systems"), t)).toBeLessThanOrEqual(97);
  });
  it("the same role posted for several offices is listed once", () => {
    const rows = [{ w: { company: "Mollie", title: "Senior UI Engineer" } }, { w: { company: "mollie", title: "Senior  UI Engineer" } }, { w: { company: "Teya", title: "Product Manager" } }];
    expect(dedupeWorld(rows)).toHaveLength(2);
  });
});
