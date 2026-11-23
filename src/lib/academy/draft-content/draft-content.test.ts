import { describe, expect, it } from "vitest";
import { DRAFT_MODULES, DRAFT_QUESTIONS } from "./index";

const L = ["en", "pt", "es"] as const;

describe("draft course content", () => {
  it("has 12 modules, in order, with the free ones first", () => {
    expect(DRAFT_MODULES.map((m) => m.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(new Set(DRAFT_MODULES.map((m) => m.slug)).size).toBe(12);
    expect(DRAFT_MODULES.filter((m) => m.free).map((m) => m.order)).toEqual([1, 2, 3]);
  });
  it("has every text in EN, PT and ES, none empty and none a copy of the English", () => {
    for (const m of DRAFT_MODULES) {
      for (const part of ["text", "read", "example"] as const) {
        for (const l of L) {
          const v = m[part][l] as Record<string, string>;
          for (const [k, s] of Object.entries(v)) expect(s.trim().length, `${m.slug} ${part} ${l} ${k}`).toBeGreaterThan(2);
          if (l !== "en") expect(JSON.stringify(v)).not.toBe(JSON.stringify(m[part].en));
        }
      }
      expect(m.read.en.body.length, m.slug).toBeGreaterThan(1500);
      expect(m.example.en.body.length, m.slug).toBeGreaterThan(900);
    }
  });
  it("has 6 quiz questions for each module and a separate exam bank", () => {
    for (const m of DRAFT_MODULES) expect(DRAFT_QUESTIONS.filter((x) => x.module === m.slug), m.slug).toHaveLength(6);
    expect(DRAFT_QUESTIONS.filter((x) => x.module === null).length).toBeGreaterThanOrEqual(30);
    expect(DRAFT_QUESTIONS.length).toBeGreaterThanOrEqual(102);
  });
  it("has valid questions: the right answers exist, have the right shape, and options match in every language", () => {
    for (const x of DRAFT_QUESTIONS) {
      const n = x.t.en.options.length;
      const label = x.t.en.prompt;
      expect(n, label).toBeGreaterThanOrEqual(3);
      expect(n, label).toBeLessThanOrEqual(6);
      for (const l of L) {
        expect(x.t[l].options.length, `${label} ${l}`).toBe(n);
        expect(x.t[l].prompt.trim().length).toBeGreaterThan(5);
        expect(x.t[l].explanation.trim().length).toBeGreaterThan(5);
        expect(new Set(x.t[l].options).size, `${label} ${l} duplicate options`).toBe(n);
      }
      expect(x.correct.every((i) => Number.isInteger(i) && i >= 0 && i < n), label).toBe(true);
      if (x.type === "single") expect(x.correct).toHaveLength(1);
      if (x.type === "multiple") {
        expect(x.correct.length).toBeGreaterThanOrEqual(2);
        expect(new Set(x.correct).size).toBe(x.correct.length);
        expect(x.correct.length, label).toBeLessThan(n); // not "everything"
      }
      if (x.type === "order") {
        expect(x.correct, label).toHaveLength(n);
        expect(new Set(x.correct).size).toBe(n);
        expect(x.correct, `${label}: stored order must not already be the answer`).not.toEqual([...Array(n).keys()]);
      }
    }
  });
  it("does not let one option position win too often (answers are spread)", () => {
    const singles = DRAFT_QUESTIONS.filter((x) => x.type === "single");
    const count = [0, 0, 0, 0];
    for (const x of singles) count[x.correct[0]]++;
    for (const c of count) expect(c / singles.length).toBeLessThan(0.45);
  });
  it("has unique question prompts", () => {
    const prompts = DRAFT_QUESTIONS.map((x) => x.t.en.prompt);
    expect(new Set(prompts).size).toBe(prompts.length);
  });
});
