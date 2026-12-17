import { describe, expect, it } from "vitest";
import { aviOn, nextWeekly, searchRefunds } from "./core";

describe("avi core", () => {
  const s = (aviAgent: "off" | "preview" | "on", aviAgentPreview: string[] = []) => ({ aviAgent, aviAgentPreview });
  it("switch: off, preview by e-mail, on", () => {
    expect(aviOn(s("off"), { email: "a@b.c" }, { env: "production" })).toBe(false);
    expect(aviOn(s("preview", ["a@b.c"]), { email: " A@B.C " }, { env: "production" })).toBe(true);
    expect(aviOn(s("preview", ["a@b.c"]), { email: "x@b.c" }, { env: "production" })).toBe(false);
    expect(aviOn(s("on"), null, { env: "production" })).toBe(true);
  });
  it("refund below 3 good matches", () => {
    expect(searchRefunds(2)).toBe(true);
    expect(searchRefunds(3)).toBe(false);
  });
  it("weekly is 7 days later", () => {
    expect(nextWeekly(new Date("2026-12-17T10:00:00Z")).toISOString()).toBe("2026-12-24T10:00:00.000Z");
  });
});
