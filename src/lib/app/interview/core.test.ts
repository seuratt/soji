import { describe, expect, it } from "vitest";
import { feedbackSchema, questionsFor, roleFor, weekStart, QUESTIONS } from "./core";

describe("interview simulator", () => {
  it("picks the kind of role from the job fields", () => {
    expect(roleFor(["data-collection-annotation"])).toBe("annotator");
    expect(roleFor(["languages-translation"])).toBe("linguist");
    expect(roleFor(["software-engineering"])).toBe("engineer");
    expect(roleFor(["legal"])).toBe("expert");
    expect(roleFor([])).toBe("evaluator");
  });
  it("five questions with the company name", () => {
    const q = questionsFor("pt", "linguist", "Mercor");
    expect(q).toHaveLength(QUESTIONS);
    expect(q[0]).toContain("Mercor");
  });
  it("weeks start on Monday", () => {
    expect(weekStart(new Date("2026-11-18T10:00:00Z")).toISOString().slice(0, 10)).toBe("2026-11-16");
  });
  it("feedback must have one item per question and scores 1–5", () => {
    const item = { score: 4, strengths: "a", improve: "b", better: "c" };
    expect(feedbackSchema.safeParse({ overall: "x", items: Array(5).fill(item) }).success).toBe(true);
    expect(feedbackSchema.safeParse({ overall: "x", items: Array(4).fill(item) }).success).toBe(false);
    expect(feedbackSchema.safeParse({ overall: "x", items: Array(5).fill({ ...item, score: 6 }) }).success).toBe(false);
  });
});
