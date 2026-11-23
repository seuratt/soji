import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import "./node-polyfills";
import { buildCvPdf, CV_TEMPLATES } from "./pdf";
import { CV_SECTION_LABELS, cvSectionLabels, docToText, type CvDoc } from "./render";
import { isHeader } from "./rules";
import { extractFile } from "./extract";
import { buildDocx } from "@/lib/app/cv-doc";

const doc: CvDoc = {
  headline: "Avaliador de respostas de IA",
  summary: "Avalio respostas de modelos quanto à exatidão e ao tom.",
  experience: [{ company: "Example Labs", title: "Avaliador de IA", start: "2024-01", end: "Atual", bullets: ["Avaliei 3,000 respostas com uma rubrica"] }],
  education: [{ institution: "Universidade de Lisboa", degree: "Licenciatura", year: "2020" }],
  skills: ["Anotação", "Rubricas"],
  languages: [{ language: "Português", level: "Nativo" }],
  certifications: ["SOJI Academy"],
  links: ["https://linkedin.com/in/example"],
};

describe("section titles in the document language (spec CV IA §8.2)", () => {
  it("every label is recognised by the rule engine's section finder", () => {
    for (const [l, lb] of Object.entries(CV_SECTION_LABELS)) {
      expect(isHeader(lb.experience), `${l} experience`).toBe("experience");
      expect(isHeader(lb.education), `${l} education`).toBe("education");
      expect(isHeader(lb.skills), `${l} skills`).toBe("skills");
      expect(isHeader(lb.summary), `${l} summary`).toBe("summary");
    }
  });
  it("unknown locales fall back to English", () => {
    expect(cvSectionLabels("hi")).toEqual(CV_SECTION_LABELS.en);
  });
  it("plain text uses them; the default stays English for the public CV Review", () => {
    expect(docToText(doc, {}, undefined, cvSectionLabels("pt"))).toContain("EXPERIÊNCIA");
    expect(docToText(doc)).toContain("EXPERIENCE");
  });
  it("Word uses them and the model's font", () => {
    const xml = strFromU8(unzipSync(buildDocx(doc, { name: "Ana" }, cvSectionLabels("de"), "executive"))["word/document.xml"]!);
    expect(xml).toContain("BERUFSERFAHRUNG");
    expect(xml).toContain("ZUSAMMENFASSUNG");
    expect(xml).toContain('w:ascii="Georgia"');
  });
  it("all five PDF models keep a real, selectable text layer with the translated titles", async () => {
    for (const template of CV_TEMPLATES) {
      const pdf = await buildCvPdf(doc, { name: "Ana Example", email: "ana@example.test" }, { mode: "final", country: "PT", template, labels: cvSectionLabels("pt") });
      const { result } = await extractFile(pdf);
      const text = result.text.replace(/\s+/g, " ");
      expect(text, template).toContain("EXPERIÊNCIA");
      expect(text, template).toContain("RESUMO");
      expect(text, template).toContain("Avaliei 3,000 respostas");
      expect(result.hasTextLayer, template).toBe(true);
    }
  }, 30_000);
});
