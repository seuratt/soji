import { describe, expect, it } from "vitest";
import { slowDelay, SLOW_MAX_MS } from "./dev-slow";

describe("slowDelay (APP-545, development only)", () => {
  it("is never active outside development", () => {
    expect(slowDelay("production", "800", "800")).toEqual({ delay: 0 });
    expect(slowDelay("test", "800", undefined)).toEqual({ delay: 0 });
    expect(slowDelay(undefined, "800", "800")).toEqual({ delay: 0 });
  });
  it("sets, reads and clears the cookie in development", () => {
    expect(slowDelay("development", "800", undefined)).toEqual({ delay: 800, set: "800" });
    expect(slowDelay("development", null, "600")).toEqual({ delay: 600 });
    expect(slowDelay("development", "0", "600")).toEqual({ delay: 0, clear: true });
  });
  it("caps the delay and ignores junk", () => {
    expect(slowDelay("development", "99999", undefined).delay).toBe(SLOW_MAX_MS);
    expect(slowDelay("development", "abc", undefined)).toEqual({ delay: 0 });
    expect(slowDelay("development", null, "-5")).toEqual({ delay: 0 });
  });
});
