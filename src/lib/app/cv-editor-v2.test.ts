import { describe, expect, it } from "vitest";
import { CV_DOC_LIMITS as L } from "@/lib/cv/cv-limits";
import { CvAnalysisResult } from "@/lib/cv/schema";
import { CV_SECTION_LABELS } from "@/lib/cv/cv-options";
import { docToText, type CvDoc } from "@/lib/cv/render";
import { itemName, editorInput, editorStateFrom, editorSteps, moveItem, previewBlocks, previewText, skillBlock, stepOfField, validateCvEditor } from "./cv-editor-v2";

const doc: CvDoc = {
  headline: "AI data rater",
  summary: "Rater with 3 years of RLHF work.",
  experience: [
    { company: "Outlier", title: "Rater", start: "2023-01", end: "Present", location: "Remote", bullets: ["Ranked 4,000 answers", "Wrote guidelines"] },
    { company: "Mercor", title: "Reviewer", start: "2021-02", end: "2022-12", bullets: [] },
  ],
  education: [{ institution: "Universidade de Lisboa", degree: "BA Linguistics", year: "2020" }],
  skills: ["RLHF", "Python"],
  languages: [{ language: "Portuguese", level: "Native" }],
  certifications: ["Google Data Analytics"],
  links: ["https://example.com"],
} as CvDoc;
const v = { label: "Base", doc, template: "modern", sectionOrder: ["skills", "summary"] };

describe("v2 CV editor state (APP-532 D)", () => {
  it("starts from the version, or from a kept draft", () => {
    const s = editorStateFrom(v);
    expect(s.template).toBe("modern");
    expect(s.order[0]).toBe("skills");
    expect(s.roles[0]!.bullets.map((b) => b.text)).toEqual(doc.experience[0]!.bullets);
    expect(new Set([...s.roles.map((r) => r.key), ...s.skills.map((x) => x.key)]).size).toBe(s.roles.length + s.skills.length);
    const d = editorStateFrom(v, { label: "Draft", doc: { ...doc, headline: "X" }, template: "minimal", sectionOrder: ["links"] as never });
    expect([d.label, d.headline, d.template]).toEqual(["Draft", "X", "minimal"]);
  });

  it("unknown templates fall back to classic", () => {
    expect(editorStateFrom({ ...v, template: "fancy" }).template).toBe("classic");
  });

  it("builds the save input: trimmed, empty points and skills dropped, facts untouched", () => {
    const s = editorStateFrom(v);
    s.label = "  Rater CV ";
    s.roles[0]!.bullets = [" One ", "", "  "].map((text, i) => ({ key: `b${i}`, text }));
    s.skills = ["RLHF", " "].map((text, i) => ({ key: `s${i}`, text }));
    const out = editorInput(s, doc);
    expect(out.label).toBe("Rater CV");
    expect(out.doc.experience[0]!.bullets).toEqual(["One"]);
    expect(out.doc.experience[0]).not.toHaveProperty("key");
    expect(out.doc.skills).toEqual(["RLHF"]);
    expect(out.doc.education).toBe(doc.education);
    expect(CvAnalysisResult.shape.improvedCv.safeParse(out.doc).success).toBe(true);
  });

  it("moves items within bounds", () => {
    expect(moveItem(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });

  it("has one step per role between the intro and the facts", () => {
    expect(editorSteps(2).map((s) => s.kind)).toEqual(["intro", "role", "role", "facts", "skills", "layout", "review"]);
  });
});

describe("validation with the shared limits (same numbers as the server schema)", () => {
  it("passes a valid version", () => {
    expect(validateCvEditor(editorStateFrom(v))).toEqual({});
  });

  it("flags each limit on its own field", () => {
    const s = editorStateFrom(v);
    s.label = " ";
    s.headline = "x".repeat(L.headline + 1);
    s.summary = "x".repeat(L.summary + 1);
    s.roles[0]!.bullets = Array.from({ length: L.bullets + 1 }, (_, i) => ({ key: `b${i}`, text: i === 0 ? "x".repeat(L.bulletLength + 1) : "ok" }));
    s.skills = [...Array.from({ length: L.skills + 1 }, (_, i) => `s${i}`), "y".repeat(L.skillLength + 1)].map((text, i) => ({ key: `k${i}`, text }));
    const e = validateCvEditor(s);
    expect(e["cv-label"]).toEqual({ key: "required" });
    expect(e["cv-headline"]).toEqual({ key: "tooLong", n: L.headline });
    expect(e["cv-summary"]).toEqual({ key: "tooLong", n: L.summary });
    expect(e["cv-role-0-bullets"]).toEqual({ key: "tooMany", n: L.bullets });
    expect(e["cv-role-0-b-0"]).toEqual({ key: "tooLong", n: L.bulletLength });
    expect(e["cv-skills"]).toEqual({ key: "tooMany", n: L.skills });
    expect(e[`cv-skill-${L.skills + 1}`]).toEqual({ key: "tooLong", n: L.skillLength });
  });

  it("client limits equal the server schema limits", () => {
    const shape = CvAnalysisResult.shape.improvedCv;
    const s = editorStateFrom(v);
    s.headline = "x".repeat(L.headline);
    s.summary = "x".repeat(L.summary);
    expect(shape.safeParse(editorInput(s, doc).doc).success).toBe(true);
    s.headline = "x".repeat(L.headline + 1);
    expect(shape.safeParse(editorInput(s, doc).doc).success).toBe(false);
  });

  it("knows which step holds a field", () => {
    const steps = editorSteps(2);
    expect(steps[stepOfField("cv-role-1-b-0", steps)]).toEqual({ kind: "role", i: 1 });
    expect(steps[stepOfField("cv-skill-3", steps)]!.kind).toBe("skills");
    expect(steps[stepOfField("cv-label", steps)]!.kind).toBe("intro");
  });

  it("explains why a skill can't be added", () => {
    expect(skillBlock(["RLHF"], " ")).toBe("empty");
    expect(skillBlock(["RLHF"], "rlhf")).toEqual({ key: "duplicate" });
    expect(skillBlock(Array.from({ length: L.skills }, (_, i) => `s${i}`), "new")).toEqual({ key: "tooMany", n: L.skills });
    expect(skillBlock([], "z".repeat(L.skillLength + 1))).toEqual({ key: "tooLong", n: L.skillLength });
    expect(skillBlock(["RLHF"], "SQL")).toBeNull();
  });
});

describe("preview parity with the text export / PDF content", () => {
  for (const locale of ["en", "pt", "es"] as const) {
    it(`same text and order as docToText (${locale})`, () => {
      const labels = CV_SECTION_LABELS[locale];
      const order = ["skills", "summary", "experience"];
      expect(previewText(doc.headline, previewBlocks(doc, order, labels))).toBe(docToText(doc, {}, order, labels));
    });
  }

  it("empty sections leave no heading", () => {
    const blocks = previewBlocks({ ...doc, certifications: [], links: [] } as CvDoc, [], CV_SECTION_LABELS.en);
    expect(blocks.map((b) => b.key)).not.toContain("links");
  });
});

describe("item names for move/remove buttons", () => {
  it("uses the item text, shortened", () => {
    expect(itemName("  Liderei   a migração ")).toBe("Liderei a migração");
    expect(itemName("x".repeat(60), 10)).toBe(`${"x".repeat(9)}…`);
  });
});
