import { describe, expect, it } from "vitest";
import { cleanAnswers, jobPrepOutputSchema } from "./core";

describe("Avi pre-written answers", () => {
  it("keeps answers whose numbers are known and drops invented ones", () => {
    const known = new Set(["5"]);
    expect(cleanAnswers({ salary: "I expect 60000 a year.", availability: "I can start with a 5-day notice.", workAuth: "", whyUs: "Your product helps small teams." }, known)).toEqual({
      salary: "", availability: "I can start with a 5-day notice.", workAuth: "", whyUs: "Your product helps small teams.",
    });
    expect(cleanAnswers({ salary: "60000", availability: "", workAuth: "", whyUs: "" }, known)).toBeUndefined();
    expect(cleanAnswers(undefined, known)).toBeUndefined();
  });
  it("answers are optional in the stored output (older executors and the Codex worker omit them)", () => {
    const base = { headline: "h", summary: "s", skills: [], bullets: [], message: "m", notes: [], injectionSuspected: false };
    expect(jobPrepOutputSchema.safeParse(base).success).toBe(true);
    expect(jobPrepOutputSchema.safeParse({ ...base, answers: { salary: "a", availability: "b", workAuth: "", whyUs: "c" } }).success).toBe(true);
  });
});
