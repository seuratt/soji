import { describe, expect, it } from "vitest";
import { analyzeCv } from "./analyze";
import { extractPasted } from "./extract";
import { bulletEvidence } from "./evidence";
import { buildSentence, evidenceCandidates, previewFixes } from "./evidence-fix";

const BULLETS = [
  "Assess AI-generated interfaces and wireframes against usability standards for the review team",
  "Apply senior design judgement to rank and refine model outputs used in training data",
  "Improved navigation and information architecture on citizen-facing platforms for the ministry",
  "Wrote the weekly design guidance for the wider product organisation and its partners",
  "Reviewed 12 prototypes per week for the accessibility group",
];
const TEXT = `Alex Morgan\nalex@example.com\n\nEXPERIENCE\nAcme\nJan 2019 - Jan 2022\n${BULLETS.map((b) => `- ${b}.`).join("\n")}\n\nEDUCATION\nBSc\n\nSKILLS\nDesign`;
const analysis = () => analyzeCv(extractPasted(TEXT), { field: "creative_media", country: "GB", fileType: "text", goal: "both" });

describe("evidence fixes", () => {
  it("builds the sentence only from what the person typed", () => {
    const s = buildSentence({ bullet: BULLETS[0] + ".", kind: "volume", n: "1000", unit: "outputs", per: "month", approx: true }, "en");
    expect(s).toBe(`${BULLETS[0]}, about 1000 outputs per month.`);
    expect(bulletEvidence(s!).supported).toBe(true);
  });

  it("refuses an ambiguous or missing number, and never turns '1k' into a figure", () => {
    expect(buildSentence({ bullet: BULLETS[0], kind: "volume", n: "1k", unit: "outputs", per: "month" }, "en")).toBeNull();
    expect(buildSentence({ bullet: BULLETS[0], kind: "volume", n: "0", unit: "outputs", per: "month" }, "en")).toBeNull();
    expect(buildSentence({ bullet: BULLETS[0], kind: "volume", n: "12", unit: "", per: "month" }, "en")).toBeNull();
    expect(buildSentence({ bullet: BULLETS[0], kind: "volume", n: "12", unit: "<b>x</b>", per: "month" }, "en")).toBeNull();
  });

  it("speaks the language of the CV", () => {
    expect(buildSentence({ bullet: "Revi avaliações da equipa", kind: "volume", n: "40", unit: "avaliações", per: "week", approx: true }, "pt")).toContain("cerca de 40 avaliações por semana");
    expect(buildSentence({ bullet: "Reduje errores del equipo", kind: "change", n: "30", measure: "errores", direction: "reduce" }, "es")).toContain("reduciendo errores en 30%");
  });

  it("picks bullets without evidence, never the ones that already have it", () => {
    const c = evidenceCandidates(TEXT, 3);
    expect(c).toHaveLength(3);
    expect(c.some((b) => b.includes("12 prototypes"))).toBe(false);
  });

  it("says what the fixes would be worth, with the same rules and ledger, and stores nothing", () => {
    const a = analysis();
    expect(a.findings.some((f) => f.id === "R-D01")).toBe(true);
    const picks = evidenceCandidates(TEXT, 3).map((bullet) => ({ bullet, sentence: buildSentence({ bullet, kind: "volume", n: "40", unit: "reviews", per: "week" }, "en")! }));
    const one = previewFixes(a, TEXT, picks.slice(0, 1));
    const three = previewFixes(a, TEXT, picks);
    expect(three.delta).toBeGreaterThanOrEqual(one.delta);
    expect(three.delta).toBeGreaterThan(0);
    expect(three.score).toBe(a.score + three.delta);
    expect(previewFixes(a, TEXT, []).delta).toBe(0);
  });
});
