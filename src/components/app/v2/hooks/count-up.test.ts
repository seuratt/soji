import { describe, expect, it, vi } from "vitest";
import { countUpValue, easeOutCubic, initialCountUp, shouldCountUp } from "./count-up";

const ANIM = { reducedMotion: false, duration: 600 };

describe("count-up maths (APP-503)", () => {
  it("first paint shows the final value (server, hydration, no JS)", () => {
    expect(initialCountUp(1592.67)).toBe(1592.67);
    expect(initialCountUp(-10)).toBe(-10);
    expect(shouldCountUp(initialCountUp(6), 6, ANIM)).toBe(false); // mount (and StrictMode's second mount) does nothing
  });

  it("counts only when the value changes, from what is on screen", () => {
    expect(shouldCountUp(6, 7, ANIM)).toBe(true);
    expect(countUpValue(6, 7, 0, 600)).toBe(6);
    expect(countUpValue(6, 7, 600, 600)).toBe(7);
  });

  it("a change in the middle restarts from the number currently visible", () => {
    const visible = countUpValue(0, 100, 200, 600); // first count interrupted at 200 ms
    expect(visible).toBeGreaterThan(0);
    expect(visible).toBeLessThan(100);
    expect(countUpValue(visible, 40, 0, 600)).toBe(visible); // second count starts where the first stopped, not at 100
    expect(countUpValue(visible, 40, 600, 600)).toBe(40);
  });

  it("works with negatives and decimals, landing exactly on the target", () => {
    expect(countUpValue(-10, 25.5, 600, 600)).toBe(25.5);
    expect(countUpValue(1592.67, -10, 600, 600)).toBe(-10);
    const mid = countUpValue(-10, 25.5, 300, 600);
    expect(mid).toBeGreaterThan(-10);
    expect(mid).toBeLessThan(25.5);
  });

  it("eases out and never overshoots", () => {
    expect(countUpValue(0, 100, 300, 600)).toBeGreaterThan(50);
    for (let t = 0; t <= 600; t += 16) expect(countUpValue(0, 100, t, 600)).toBeLessThanOrEqual(100);
  });

  it("reduced motion or zero duration jumps straight", () => {
    expect(shouldCountUp(6, 7, { reducedMotion: true, duration: 600 })).toBe(false);
    expect(shouldCountUp(6, 7, { reducedMotion: false, duration: 0 })).toBe(false);
    expect(countUpValue(6, 7, 0, 0)).toBe(7);
  });

  it("is monotonic over a frame loop driven by fake timers", () => {
    vi.useFakeTimers();
    const start = Date.now();
    const seen: number[] = [];
    const timer = setInterval(() => seen.push(countUpValue(2, 6, Date.now() - start, 600)), 16);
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
