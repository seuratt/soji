import { describe, expect, it, vi } from "vitest";
import { countUpValue, easeOutCubic } from "./count-up";

describe("count-up maths (APP-503)", () => {
  it("starts at `from`, ends exactly at `to`", () => {
    expect(countUpValue(0, 1592.67, 0, 600)).toBe(0);
    expect(countUpValue(0, 1592.67, 600, 600)).toBe(1592.67);
    expect(countUpValue(0, 1592.67, 5000, 600)).toBe(1592.67);
  });

  it("eases out: more than half the way at half the time, and never overshoots", () => {
    const mid = countUpValue(0, 100, 300, 600);
    expect(mid).toBeGreaterThan(50);
    expect(mid).toBeLessThan(100);
    for (let t = 0; t <= 600; t += 16) expect(countUpValue(0, 100, t, 600)).toBeLessThanOrEqual(100);
  });

  it("counts down from a previous value too", () => {
    expect(countUpValue(10, 4, 0, 600)).toBe(10);
    expect(countUpValue(10, 4, 600, 600)).toBe(4);
    expect(countUpValue(10, 4, 300, 600)).toBeLessThan(10);
  });

  it("zero duration jumps to the end (reduced motion path)", () => {
    expect(countUpValue(0, 42, 0, 0)).toBe(42);
  });

  it("is monotonic over a frame loop driven by fake timers", () => {
    vi.useFakeTimers();
    const start = Date.now();
    const seen: number[] = [];
    const timer = setInterval(() => seen.push(countUpValue(0, 6, Date.now() - start, 600)), 16);
    vi.advanceTimersByTime(700);
    clearInterval(timer);
    vi.useRealTimers();
    expect(seen.at(-1)).toBe(6);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
  });

  it("easeOutCubic is clamped to [0, 1]", () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });
});
