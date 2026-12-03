import { describe, expect, it } from "vitest";
import type { CvDoc } from "@/lib/cv/render";
import { answersText, applyDecisions, cleanDeclined, cvChanges, reinforceQuestions } from "./changes";

const doc = (o: Partial<CvDoc> = {}): CvDoc =>
  ({
    headline: "Customer support agent",
    summary: "Support agent with experience in retail.",
    skills: ["Zendesk", "Excel", "Spanish"],
    experience: [
      { title: "Support agent", company: "Acme", location: "Lisbon", start: "2021", end: "Present", bullets: ["Answered customer e-mails and calls", "Trained new colleagues"] },
      { title: "Cashier", company: "Shop", location: "Porto", start: "2019", end: "2021", bullets: ["Handled 120 sales a day"] },
    ],
    education: [],
    languages: [],
    certifications: [],
    links: [],
    ...o,
  }) as CvDoc;

describe("AI changes (APP-557/558)", () => {
  const src = doc();
  const ai = doc({ headline: "Customer support specialist", skills: ["Zendesk", "Spanish", "Excel"], experience: [{ ...src.experience[0]!, bullets: ["Trained new colleagues", "Answered customer e-mails and calls"] }, src.experience[1]!] });

  it("one item per changed field; a role's bullets are one item; unchanged fields are not listed", () => {
    const c = cvChanges(src, ai, [{ field: "headline", why: "Matches the role's title." }]);
    expect(c.map((x) => x.id)).toEqual(["headline", "skills", "bullets:0"]);
    expect(c[0]).toMatchObject({ before: ["Customer support agent"], after: ["Customer support specialist"], why: "Matches the role's title." });
    expect(c[2]).toMatchObject({ roleLabel: "Support agent · Acme", why: null });
  });

  it("declining an item puts the source back in the new version only; accepting keeps the AI text; the source is untouched", () => {
    const before = JSON.stringify(src);
    const out = applyDecisions(src, ai, ["headline", "bullets:0"]);
    expect(out.headline).toBe(src.headline);
    expect(out.experience[0]!.bullets).toEqual(src.experience[0]!.bullets);
    expect(out.skills).toEqual(ai.skills);
    expect(JSON.stringify(src)).toBe(before);
    expect(applyDecisions(src, ai, [])).toEqual(ai);
  });

  it("forged or stale ids are dropped", () => {
    expect(cleanDeclined(cvChanges(src, ai), ["skills", "bullets:9", 3, "skills"])).toEqual(["skills"]);
    expect(cleanDeclined(cvChanges(src, ai), "x")).toEqual([]);
  });

  it("3–5 questions from bullets with no number, worded by topic, in the person's language", () => {
    const q = reinforceQuestions(src, "pt");
    expect(q.map((x) => x.question)).toEqual(["Quantos clientes atendias por dia (ou por semana)?", "Quantas pessoas tinha a equipa (ou formaste)?"]);
    expect(q.every((x) => !/\d/.test(x.bullet))).toBe(true);
    expect(reinforceQuestions(src, "es")[0]!.question).toMatch(/^¿A cuántos clientes/);
    const many = doc({ experience: [{ ...src.experience[0]!, bullets: Array.from({ length: 8 }, (_, i) => `Did a careful piece of work number ${"abcdefgh"[i]} for the store`) }] });
    expect(reinforceQuestions(many, "en").length).toBeLessThanOrEqual(5);
  });

  it("answers become plain fact lines; empty answers are dropped", () => {
    expect(answersText([{ question: "How many customers?", answer: " About 40 a day " }, { question: "Team?", answer: "" }])).toBe("How many customers? → About 40 a day");
  });
});
