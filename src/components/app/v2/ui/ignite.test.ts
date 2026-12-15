import { describe, expect, it } from "vitest";
import { IGNITE_AT, igniteShare } from "./ignite";

describe("Ignite", () => {
  it("maps the drag to a 0–1 share of the free track", () => {
    expect(igniteShare(0, 300, 52)).toBe(0);
    expect(igniteShare(124, 300, 52)).toBe(0.5);
    expect(igniteShare(-40, 300, 52)).toBe(0);
    expect(igniteShare(999, 300, 52)).toBe(1);
  });
  it("never divides by zero on a tiny track", () => {
    expect(igniteShare(10, 40, 52)).toBe(1);
  });
  it("fires near the end, not halfway", () => {
    expect(IGNITE_AT).toBeGreaterThan(0.5);
    expect(IGNITE_AT).toBeLessThan(1);
  });
});
