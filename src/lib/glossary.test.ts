import { describe, expect, it } from "vitest";
import { ALL_LOCALES } from "@/i18n/config";
import { GLOSSARY, getGlossaryTerm, rolesUsing, termInSentence, termText, words } from "./glossary";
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
    const job = (title: string, summary = "") => ({ translations: [{ locale: "pt", title: "x" }, { locale: "en", title, summary }] });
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

describe("glossary role matching avoids false positives (QA D5a F5-5)", () => {
  const job = (title: string, summary = "") => ({ translations: [{ locale: "en", title, summary }] });
  const hits = (slug: string, title: string, summary = "") => rolesUsing(getGlossaryTerm(slug)!, [job(title, summary)]).length === 1;
  it("rejects the reported false positives", () => {
    expect(hits("red-teaming", "Engineer", "Join a structured team; shared team rituals")).toBe(false);
    expect(hits("ai-tutor", "Content Writer", "Write a tutorial for our users")).toBe(false);
    expect(hits("preference-ranking", "Website Designer (UK-Based)", "strong preference for Pentagram-caliber backgrounds")).toBe(false);
    expect(hits("side-by-side-evaluation", "Engineer", "work side by side with our engineers")).toBe(false);
    expect(hits("golden-set", "Recruiter", "the gold standard in hiring")).toBe(false);
    expect(hits("prompt-evaluation", "Accountant", "ensure prompt payment of invoices")).toBe(false);
    expect(hits("ai-evaluator", "Accountant", "evaluate vendor contracts")).toBe(false);
  });
  it("still finds the real uses", () => {
    expect(hits("red-teaming", "AI Red Teamer")).toBe(true);
    expect(hits("ai-tutor", "Math Tutor - AI Training")).toBe(true);
    expect(hits("preference-ranking", "Generalist", "Rank model responses and write preference judgments")).toBe(true);
    expect(hits("side-by-side-evaluation", "Rater", "side-by-side evaluation of two chatbots")).toBe(true);
    expect(hits("golden-set", "QA Lead", "maintain golden sets for annotators")).toBe(true);
    expect(hits("prompt-evaluation", "Writer", "Write creative prompts and responses")).toBe(true);
    expect(hits("ai-evaluator", "AI Evaluator")).toBe(true);
    expect(hits("ai-evaluator", "Legal Expert", "Evaluate AI responses on contract law")).toBe(true);
  });
});

it("term names are lower case inside a sentence, except acronyms and German nouns (QA D5a F5-10)", () => {
  expect(termInSentence("Rubric", "en")).toBe("rubric");
  expect(termInSentence("Red teaming", "en")).toBe("red teaming");
  expect(termInSentence("Golden set (conjunto de referência)", "pt")).toBe("golden set");
  expect(termInSentence("RLHF (reinforcement learning from human feedback)", "en")).toBe("RLHF");
  expect(termInSentence("AI evaluator", "en")).toBe("AI evaluator");
  expect(termInSentence("SFT (ajuste fino supervisionado)", "pt")).toBe("SFT");
  expect(termInSentence("Datenannotation", "de")).toBe("Datenannotation");
});

it("no non-AI senses of annotate or rater (QA FINAL_1 FQ-6)", () => {
  const job = (title: string, summary = "") => ({ translations: [{ locale: "en", title, summary }] });
  const hits = (slug: string, title: string, summary = "") => rolesUsing(getGlossaryTerm(slug)!, [job(title, summary)]).length === 1;
  expect(hits("data-annotation", "Research Assistant", "Prepare an annotated bibliography")).toBe(false);
  expect(hits("ai-evaluator", "Film Rater")).toBe(false);
  expect(hits("ai-evaluator", "Credit Rater", "rate corporate credit")).toBe(false);
  expect(hits("ai-evaluator", "Search Quality Rater")).toBe(false);
  expect(hits("search-quality-rater", "Search Quality Rater")).toBe(true);
  expect(hits("data-annotation", "Image Annotator")).toBe(true);
  expect(hits("data-annotation", "Generalist", "Annotate images for a vision model")).toBe(true);
  expect(hits("ai-evaluator", "AI Rater")).toBe(true);
});
