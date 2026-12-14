import { describe, expect, it } from "vitest";
import { answersDocLocale, answersLatinShare, cvAiRules, validateCvCreate } from "./core";
import type { CvDoc } from "@/lib/cv/render";

/** Prod 2026-12-14: two CREATE requests failed 3 times each (new_skill, facts_changed) — answers in Chinese, CV in English. */
const base = { headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [] } as unknown as CvDoc;
const exp = (did: string) => ({ company: "Lab Norte", title: "Analista de dados", start: "2021-03", end: "", did, results: "" });

describe("CREATE · language of the answers", () => {
  it("answers mostly in another script are measured (refused before credits by the service)", () => {
    const zh = { targetRole: "人工智能研发", experiences: [{ company: "个人开发", title: "总工程师", start: "11/2025", end: "10/2026", did: "独立设计了一个微型模型架构。", results: "" }], education: [{ school: "广东理工学院", degree: "人工智能", start: "", end: "2025" }], skills: ["人工智能研发"], languages: [{ name: "中文母语，英语C1", level: "" }], other: "" };
    expect(answersLatinShare(zh)).toBeLessThan(0.5);
    const pt = { targetRole: "Analista de dados", experiences: [exp("Faço relatórios semanais de vendas em Excel e Power BI para a equipa comercial.")], education: [], skills: ["Excel"], languages: [], other: "" };
    expect(answersLatinShare(pt)).toBeGreaterThan(0.9);
  });

  it("the CV language follows the answers (Portuguese answers → pt CV), short answers keep the account language", () => {
    const pt = { targetRole: "Analista de dados", experiences: [exp("Faço os relatórios semanais de vendas para a equipa comercial da empresa, com os dados do CRM e das lojas, e apresento os resultados na reunião de segunda.")], education: [], skills: [], languages: [], other: "" };
    expect(answersDocLocale(pt, "en")).toBe("pt");
    expect(answersDocLocale({ ...pt, experiences: [exp("Relatórios.")] }, "en")).toBe("en");
  });

  it("languages written together in one field pass when the CV lists them apart, with the same words", () => {
    const answers = { targetRole: "Analista de dados", experiences: [exp("Faço relatórios semanais de vendas.")], education: [], skills: [], languages: [{ name: "Português nativo, Inglês C1", level: "" }], other: "" };
    const out = (languages: { language: string; level: string }[]) => ({
      cv: { ...base, headline: "Analista de dados", summary: "", experience: [{ company: "Lab Norte", title: "Analista de dados", start: "2021-03", end: "Presente", bullets: ["Faço relatórios semanais de vendas"] }], languages },
      questions: [],
      notes: [],
      injectionSuspected: false,
    });
    const v = validateCvCreate(out([{ language: "Português", level: "nativo" }, { language: "Inglês", level: "C1" }]), base, answers);
    expect(v.ok ? [] : v.issues).toEqual([]);
    // still strict: a level or language the person never wrote is refused
    const bad = validateCvCreate(out([{ language: "Inglês", level: "C2" }]), base, answers);
    expect(bad.ok ? [] : bad.issues).toContain("facts_changed");
    const bad2 = validateCvCreate(out([{ language: "Francês", level: "B1" }]), base, answers);
    expect(bad2.ok ? [] : bad2.issues).toContain("facts_changed");
  });

  it("the CREATE rules tell the model to write in the answers' language and never translate facts", () => {
    expect(cvAiRules("CREATE").join("\n")).toMatch(/docLocale[\s\S]*Never translate/);
  });
});
