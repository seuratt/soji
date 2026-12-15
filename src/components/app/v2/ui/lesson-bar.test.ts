import { describe, expect, it } from "vitest";
import { lessonShare } from "./lesson-bar";

describe("LessonBar", () => {
  it("shares the bar by step, clamped to 0–1", () => {
    expect(lessonShare(2, 5)).toBeCloseTo(0.4);
    expect(lessonShare(5, 5)).toBe(1);
    expect(lessonShare(9, 5)).toBe(1);
    expect(lessonShare(-1, 5)).toBe(0);
    expect(lessonShare(1, 0)).toBe(0);
  });
});
