import { describe, expect, it } from "vitest";
import { parseCvStructure } from "@/lib/cv/structure";
import * as P from "@/lib/cv/__fixtures__/professions";
import { deduceFromDraft, educationLevelOf, levelOfTitle, workMonths } from "./cv-deduce";
import { escoIndex } from "./esco";
import { resolveOccupation } from "./esco-search";
import { structureToDraft } from "./profile";

/** Pedro 16/12: the CV import fills profession, level, years and schooling for any job (rules + ESCO, no AI). */
const NOW = new Date("2026-12-16T12:00:00Z");
const ix = escoIndex();
const read = (text: string, locale: string) =>
  deduceFromDraft(structureToDraft(parseCvStructure(text)), (q) => {
    const h = resolveOccupation(ix, q, locale);
    return h ? { id: h.id, label: h.label } : null;
  }, NOW);

describe("deduceFromDraft · many professions", () => {
  it.each([
    ["nurse PT", P.NURSE_PT, "pt", { seniority: "senior", experience: "y5p", educationLevel: "bachelor" }, /^Enfermeira/],
    ["accountant ES", P.ACCOUNTANT_ES, "es", { seniority: "senior", experience: "y5p", educationLevel: "master" }, /^Contable/],
    ["driver PT", P.DRIVER_PT, "pt", { seniority: "senior", experience: "y5p", educationLevel: "secondary" }, /^Motorista/],
    ["engineer EN", P.ENGINEER_EN, "en", { seniority: "senior", experience: "y5p", educationLevel: "bachelor" }, /^Software Engineer$/],
    ["teacher PT", P.TEACHER_PT, "pt", { seniority: "senior", experience: "y5p", educationLevel: "master" }, /^Professora/],
    ["lawyer PT", P.LAWYER_PT, "pt", { seniority: "senior", experience: "y5p", educationLevel: "master" }, /^Advogada$/],
    ["chef EN", P.CHEF_EN, "en", { seniority: "lead", experience: "y5p", educationLevel: "vocational" }, /^Head Chef$/],
    ["warehouse ES", P.WAREHOUSE_ES, "es", { seniority: "senior", experience: "y5p", educationLevel: "secondary" }, /^Operario de Almac/],
    ["marketer EN", P.MARKETER_EN, "en", { seniority: "mid", experience: "y3_5", educationLevel: "bachelor" }, /^Marketing Coordinator$/],
  ])("%s", (_, text, locale, fields, profession) => {
    const d = read(text, locale);
    expect(d).toMatchObject(fields);
    expect(d.profession).toMatch(profession);
    expect(d.targetTitles.length).toBeGreaterThan(0);
    expect(d.targetTitles.length).toBeLessThanOrEqual(3);
  });

  it("links the profession to ESCO when the occupation exists there", () => {
    expect(read(P.NURSE_PT, "pt").professionEsco).toBeTruthy();
    expect(read(P.LAWYER_PT, "pt").professionEsco).toBeTruthy();
    expect(read(P.ENGINEER_EN, "en").professionEsco).toBeTruthy();
  });

  it("guesses nothing from an empty CV", () => {
    const d = read("Just some words without any structure at all", "en");
    expect(d).toMatchObject({ profession: null, professionEsco: null, seniority: null, experience: null, educationLevel: null, targetTitles: [] });
  });
});

describe("cv-deduce rules", () => {
  it("reads the level from the title in several languages", () => {
    expect(levelOfTitle("Head Chef")).toBe("lead");
    expect(levelOfTitle("Sous Chef")).toBeNull();
    expect(levelOfTitle("Enfermeira Coordenadora")).toBe("lead");
    expect(levelOfTitle("Contable Senior")).toBe("senior");
    expect(levelOfTitle("Advogada Estagiária")).toBe("intern");
    expect(levelOfTitle("Becario de Marketing")).toBe("intern");
    expect(levelOfTitle("Diretor Comercial")).toBe("director");
    expect(levelOfTitle("Enfermeira")).toBeNull();
  });

  it("counts overlapping roles once", () => {
    const r = (startDate: string, endDate: string | null, current = false) => ({ title: "x", company: "", startDate, endDate, current, bullets: [] });
    expect(workMonths([r("2020-01", "2020-12"), r("2020-06", "2021-06")], NOW)).toBe(18);
    expect(workMonths([r("2025-01", null, true)], NOW)).toBe(24);
    expect(workMonths([], NOW)).toBeNull();
  });

  it("keeps the highest schooling", () => {
    const e = (degree: string, school = "") => ({ school, degree, startDate: null, endDate: null });
    expect(educationLevelOf([e("12.º ano"), e("Licenciatura em Enfermagem")])).toBe("bachelor");
    expect(educationLevelOf([e("Graduado en ESO")])).toBe("secondary");
    expect(educationLevelOf([e("CTeSP em Redes")])).toBe("vocational");
    expect(educationLevelOf([e("Doutoramento em Química")])).toBe("phd");
    expect(educationLevelOf([])).toBeNull();
  });
});
