import { describe, expect, it } from "vitest";
import { coreTerms, differentWork } from "./relevance";

const CV = `Pedro Serra
Product Designer · Design Lead · Product Manager — UX/UI, Product Management, Design Systems & AI-Augmented Workflows
me@example.com | Portfolio: example.website
Product Designer, Design Lead and Product Manager with 4+ years designing products.
AI Training & Evaluation Expert — Product Design / UX-UI — Mercor April 2026 – Present
• Developed visual identities, catalogues, and graphic materials for brands across healthcare.
Product & Brand Designer — Inspirart April 2022 – June 2023
• Designed responsive WordPress websites.`;

describe("core terms of a CV", () => {
  const core = coreTerms(CV);
  it("come from the headline and the job-title lines, not from the bullets", () => {
    expect(core.has("product")).toBe(true);
    expect(core.has("graphic")).toBe(false);
  });
  it("tell a product designer's role from a different kind of design work", () => {
    expect(differentWork(core, "2D Graphic and Motion Designer")).toBe(true);
    expect(differentWork(core, "Senior Product Designer")).toBe(false);
    expect(differentWork(core, "UX Researcher")).toBe(false);
    expect(differentWork(core, "Design Systems Lead")).toBe(false);
  });
  it("does nothing when the CV gives too little to go on", () => {
    expect(differentWork(coreTerms("Jane\nWriter"), "Graphic Designer")).toBe(false);
  });
});
