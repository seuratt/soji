import { describe, expect, it } from "vitest";
import { classifyTitle } from "./job-taxonomy";

const cats = (t: string) => classifyTitle(t).map((c) => c.slug);

describe("classifyTitle fixes (traffic plan T5)", () => {
  it("medical coders are healthcare, not software", () => {
    for (const t of ["Inpatient facility coder", "Inpatient Coder (CCS)", "Certified Inpatient Medical Coder", "Medical Records Coder", "Medical Coder", "Certified Medical Coder (ICD-10) — Multilingual Clinical Documentation & AI Evaluation"]) {
      expect(cats(t)).toContain("healthcare-medicine");
      expect(cats(t)).not.toContain("software-engineering");
    }
  });
  it("software coders stay software", () => {
    expect(cats("Competitive Coder")).toContain("software-engineering");
    expect(cats("Coding Author")).toContain("software-engineering");
  });
  it("a music teacher is education, not design", () => {
    expect(cats("Music Teacher")).toEqual(["education"]);
    expect(cats("Music Production Expert - German")).toContain("design-creative");
  });
  it("telecom support is not writing", () => {
    const c = cats("Telecommunications Customer Support Specialist");
    expect(c).not.toContain("writing-editing");
    expect(c).toContain("admin-support");
    expect(cats("Communications Specialist")).toContain("writing-editing");
  });
});
