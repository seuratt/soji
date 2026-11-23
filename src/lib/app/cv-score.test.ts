import { describe, expect, it } from "vitest";
import { FILE_RULES, safeScore, scoreCtxFrom, scoreDoc } from "./cv-score";
import { profileToDoc } from "./cv-doc";

const profile = {
  headline: "AI response rater and Portuguese linguist",
  summary:
    "Remote AI response rater with three years of experience evaluating model answers for accuracy, safety and tone in Portuguese and English. I follow detailed rubrics, write clear justifications and meet weekly quality targets.",
  experiences: [
    {
      title: "AI Response Rater",
      company: "Example Labs",
      startDate: "2023-01",
      endDate: null,
      current: true,
      bullets: [
        "Rated 3,000 model answers against a 12-point rubric with 96% agreement with the quality team",
        "Wrote justifications for each rating, cited the policy section and flagged unsafe content",
        "Reviewed 400 Portuguese translations a month and corrected terminology",
        "Trained 5 new raters on the rubric during their first two weeks",
      ],
    },
    {
      title: "Translator",
      company: "Acme Translations",
      startDate: "2020-03",
      endDate: "2022-12",
      current: false,
      bullets: [
        "Translated 250 product pages from English to Portuguese for an online shop",
        "Built a glossary of 600 terms that cut review time by 20%",
        "Proofread marketing copy and checked tone against the brand guide",
      ],
    },
  ],
  education: [{ school: "Universidade de Lisboa", degree: "BA Linguistics", endDate: "2019-07" }],
  skills: [{ name: "Annotation" }, { name: "Rubrics" }, { name: "Translation" }, { name: "Proofreading" }, { name: "Content safety" }],
  languages: [{ code: "pt", level: "native" }, { code: "en", level: "C1" }],
  certificates: [{ name: "SOJI Academy certificate", issuer: "SOJI Academy" }],
  links: [{ url: "https://linkedin.com/in/example" }],
};
const doc = profileToDoc(profile, "Present", (c) => ({ pt: "Portuguese", en: "English" })[c] ?? c, "Native");
const ctx = scoreCtxFrom({ targetField: null, country: "PT", targetRoles: [] });

describe("scoreDoc (no AI)", () => {
  it("a good CV built from the profile scores high and never loses points for 'file' rules", () => {
    const s = scoreDoc(doc, { name: "Ana Example", email: "ana@example.test" }, "en", ctx);
    expect(s.score).toBeGreaterThanOrEqual(75);
    expect(s.findings.some((f) => FILE_RULES.has(f.id))).toBe(false);
    expect(s.categories.map((c) => c.key)).toEqual(["format", "structure", "contact", "impact", "language"]);
  });
  it("finds the sections in a Portuguese version (localised titles)", () => {
    const s = scoreDoc(doc, { name: "Ana Example", email: "ana@example.test" }, "pt", ctx, "pt");
    expect(s.findings.some((f) => f.id === "R-B01")).toBe(false);
  });
  it("a version with too little text gets no score instead of a flattering one", () => {
    const empty = { ...doc, summary: "", experience: [], skills: [] };
    expect(scoreDoc(empty, {}, "en", ctx)).toMatchObject({ score: null, insufficient: true });
    expect(safeScore(empty, {}, "en", ctx)).toBeNull();
  });
});

describe("thin versions in languages the engine does not read (bug 2026-11-12)", () => {
  it("a French version with one bullet gets no score", () => {
    const thinFr = { ...doc, experience: [{ ...doc.experience[0]!, bullets: ["Évalué 3 000 réponses de modèles avec une grille de 12 points"] }] };
    for (const l of ["fr", "de", "it"]) expect(scoreDoc(thinFr, { name: "Ana Example", email: "ana@example.test" }, l, ctx)).toMatchObject({ score: null, insufficient: true });
  });
  it("the full version still scores in French", () => {
    expect(scoreDoc(doc, { name: "Ana Example", email: "ana@example.test" }, "fr", ctx).score).not.toBeNull();
  });
});
