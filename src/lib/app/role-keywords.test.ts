import { describe, expect, it } from "vitest";
import { roleProof } from "@/lib/cv/match";
import { roleKeywordsFor, scoreWorldRow, worldTerms } from "./world-score";

describe("02/12 · role-type words (fix-wizard-count round 2)", () => {
  it("FWC-M1: managing or directing annotation is not AI-training work", () => {
    for (const role of ["rlhf", "annotation"] as const) {
      expect(roleProof(role, "Product Manager, Labeling & Annotation")).toBe(false);
      expect(roleProof(role, "Program Manager, AI Data Annotation")).toBe(false);
      expect(roleProof(role, "Director of Annotation Operations")).toBe(false);
      expect(roleProof(role, "Data Annotation Specialist")).toBe(true);
    }
    const t = worldTerms({ targetRoles: ["rlhf", "annotation"] } as never, []);
    expect(scoreWorldRow({ title: "Product Manager, Labeling & Annotation", company: "Hippocratic AI" }, t)).toBeNull();
  });
  it("FWC-M2: data_qa reads phrases only, never bare data / test / analyst / quality", () => {
    const kw = roleKeywordsFor(["data_qa"]);
    for (const bare of ["data", "test", "analyst", "quality"]) expect(kw).not.toContain(bare);
    expect(kw).toEqual(expect.arrayContaining(["data quality", "qa tester", "quality assurance", "data annotation"]));
  });
});
