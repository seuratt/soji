import { describe, expect, it } from "vitest";
import { deliveryMonday, lisbonClock, moduleForSkill, validateRunnerResult, type RunnerResult } from "./core";
import type { CvDoc } from "@/lib/cv/render";

describe("weeks", () => {
  it("Sunday evening → next day; Monday → same day; Wednesday → next Monday", () => {
    expect(deliveryMonday(new Date("2026-11-15T18:00:00Z"))).toBe("2026-11-16");
    expect(deliveryMonday(new Date("2026-11-16T07:00:00Z"))).toBe("2026-11-16");
    expect(deliveryMonday(new Date("2026-11-18T10:00:00Z"))).toBe("2026-11-23");
  });
  it("Lisbon clock (winter = UTC, summer = UTC+1)", () => {
    expect(lisbonClock(new Date("2026-11-15T18:30:00Z"))).toEqual({ hour: 18, weekday: 0 });
    expect(lisbonClock(new Date("2026-07-05T17:30:00Z"))).toEqual({ hour: 18, weekday: 0 });
  });
});

describe("skill map", () => {
  it("maps known skills and leaves the rest out", () => {
    expect(moduleForSkill("Rubric-based grading")).toBe("rubrics");
    expect(moduleForSkill("Image annotation")).toBe("multimodal-and-long-conversations");
    expect(moduleForSkill("Python")).toBeNull();
  });
});

const base: CvDoc = {
  headline: "AI rater",
  summary: "",
  experience: [{ company: "Example", title: "Rater", start: "2024-01", end: "Present", bullets: ["Rated tasks"] }],
  education: [],
  skills: ["Annotation"],
  languages: [],
  certifications: [],
  links: [],
} as unknown as CvDoc;

const result = (o: Partial<RunnerResult> = {}): RunnerResult => ({
  ranking: [{ ref: "a", score: 90, why: "fits" }, { ref: "b", score: 80, why: "fits" }],
  items: [{ ref: "a", cv: { ...base, headline: "AI rater for Portuguese" }, message: "Hello, I am applying.", messageLocale: "en" }],
  gaps: [],
  ...o,
});

describe("validateRunnerResult (no invented facts)", () => {
  const cands = new Set(["a", "b", "c"]);
  it("accepts rewording only", () => {
    const v = validateRunnerResult(result(), cands, base);
    expect(v).toMatchObject({ ok: true, issues: [] });
  });
  it("rejects jobs that were not candidates or repeated", () => {
    expect(validateRunnerResult(result({ ranking: [{ ref: "zzz", score: 1, why: "" }] }), cands, base).ok).toBe(false);
    expect(validateRunnerResult(result({ ranking: [{ ref: "a", score: 1, why: "" }, { ref: "a", score: 1, why: "" }] }), cands, base).ok).toBe(false);
  });
  it("drops an item that adds an employer, a title or changes dates", () => {
    const item = (exp: object) => result({ items: [{ ref: "a", cv: { ...base, experience: [{ ...base.experience[0]!, ...exp }] }, message: "Hi", messageLocale: "en" }] });
    expect(validateRunnerResult(item({ company: "Google" }), cands, base).issues[0]!.code).toBe("new_employer");
    expect(validateRunnerResult(item({ title: "Lead Rater" }), cands, base).issues[0]!.code).toBe("new_title");
    expect(validateRunnerResult(item({ start: "2020-01" }), cands, base).issues[0]!.code).toBe("changed_dates");
    expect(validateRunnerResult(item({ bullets: ["Reviewed model answers"] }), cands, base).badItems.size).toBe(0);
  });
  it("messages over 120 words and items for unranked jobs are dropped", () => {
    expect(validateRunnerResult(result({ items: [{ ref: "a", cv: base, message: "word ".repeat(121), messageLocale: "en" }] }), cands, base).badItems.has(0)).toBe(true);
    expect(validateRunnerResult(result({ items: [{ ref: "c", cv: base, message: "Hi", messageLocale: "en" }] }), cands, base).badItems.has(0)).toBe(true);
  });
});
