import { describe, expect, it } from "vitest";
import { auraX } from "./use-aura-follow";

describe("auraX (motion M11)", () => {
  it("follows the pointer inside 15–85 %", () => {
    expect(auraX(150, 100, 200)).toBe(25);
    expect(auraX(100, 100, 200)).toBe(15);
    expect(auraX(400, 100, 200)).toBe(85);
    expect(auraX(10, 0, 0)).toBe(50);
  });
});
