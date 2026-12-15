import { describe, expect, it } from "vitest";
import { trailOffset } from "./path-trail";

describe("PathTrail", () => {
  it("zigzags gently and repeats every 8 steps", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(trailOffset)).toEqual([0, 1, 2, 1, 0, -1, -2, -1]);
    expect(trailOffset(8)).toBe(0);
    expect(trailOffset(10)).toBe(2);
  });
  it("never leaves the ±2 track", () => {
    for (let i = 0; i < 40; i++) expect(Math.abs(trailOffset(i))).toBeLessThanOrEqual(2);
  });
});
