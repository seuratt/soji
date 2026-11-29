import { describe, expect, it } from "vitest";
import { ALL_LOCALES } from "@/i18n/config";
import { GLOSSARY, getGlossaryTerm, rolesUsing, termText, words } from "./glossary";
import { groupOf } from "./sitemap-groups";

describe("glossary", () => {
  it("has the 12 initial terms with unique slugs and related terms that exist", () => {
    expect(GLOSSARY.map((t) => t.slug)).toEqual(["rlhf", "red-teaming", "data-annotation", "ai-evaluator", "ai-tutor", "prompt-evaluation", "sft", "preference-ranking", "rubric", "golden-set", "side-by-side-evaluation", "search-quality-rater"]);
    for (const t of GLOSSARY) for (const r of t.related) expect(getGlossaryTerm(r), `${t.slug} -> ${r}`).toBeTruthy();
  });
  it("EN/PT/ES definitions are 40-60 words; every locale has every field", () => {
    for (const t of GLOSSARY) {
      for (const l of ["en", "pt", "es"]) {
        const n = words(termText(t, l).def);
        expect(n, `${t.slug} ${l} = ${n}`).toBeGreaterThanOrEqual(40);
        expect(n, `${t.slug} ${l} = ${n}`).toBeLessThanOrEqual(60);
      }
      for (const l of ALL_LOCALES) for (const k of ["name", "q", "def", "work"] as const) expect(t.text[l][k].length, `${t.slug} ${l} ${k}`).toBeGreaterThan(5);
    }
  });
  it("links roles by their English text only when the term is used", () => {
    const job = (title: string, description = "") => ({ translations: [{ locale: "pt", title: "x" }, { locale: "en", title, summary: "", description }] });
    const jobs = [job("RLHF Specialist"), job("Legal Expert", "You will red-team frontier models."), job("Medical Expert")];
    expect(rolesUsing(getGlossaryTerm("rlhf")!, jobs)).toHaveLength(1);
    expect(rolesUsing(getGlossaryTerm("red-teaming")!, jobs)).toHaveLength(1);
    expect(rolesUsing(getGlossaryTerm("golden-set")!, jobs)).toHaveLength(0);
  });
});

it("glossary pages have their own sitemap group per language", () => {
  expect(groupOf("https://hiring.sojistudio.com/glossary")).toBe("glossary-en");
  expect(groupOf("https://hiring.sojistudio.com/es/glossary/rlhf")).toBe("glossary-es");
});
