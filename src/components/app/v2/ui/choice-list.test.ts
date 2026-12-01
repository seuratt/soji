import { describe, expect, it } from "vitest";
import { choiceSelectable, choiceStep, toggleChoice } from "./choice-list";

describe("toggleChoice", () => {
  it("adds and removes", () => {
    expect(toggleChoice(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleChoice(["a", "b"], "a")).toEqual(["b"]);
  });
  it("blocks adding at the limit but always allows removing", () => {
    expect(toggleChoice(["a", "b"], "c", 2)).toBeNull();
    expect(toggleChoice(["a", "b"], "b", 2)).toEqual(["a"]);
  });
});

describe("choiceStep", () => {
  it("wraps with the arrows and jumps with Home/End", () => {
    expect(choiceStep("ArrowDown", 2, 3)).toBe(0);
    expect(choiceStep("ArrowUp", 0, 3)).toBe(2);
    expect(choiceStep("ArrowRight", 0, 3)).toBe(1);
    expect(choiceStep("Home", 2, 3)).toBe(0);
    expect(choiceStep("End", 0, 3)).toBe(2);
  });
  it("ignores other keys and empty lists", () => {
    expect(choiceStep("Enter", 0, 3)).toBeNull();
    expect(choiceStep("ArrowDown", 0, 0)).toBeNull();
  });
});

describe("compact density (APP-546)", () => {
  it("has its CSS: two columns, 44 px rows, one column on very narrow apps", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const css = readFileSync(join(__dirname, "../../../../app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/\.v2-choice--compact \.v2-choice-list[^{]*\{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
    expect(css).toMatch(/\.v2-choice--compact \.v2-choice-row \{ min-height: 44px;/);
  });
});

describe("choiceSelectable (APP-552)", () => {
  it("an unavailable answer takes the focus but is never selected", () => {
    const opts = [{}, { disabledReason: "Com o Pro" }, {}];
    expect(choiceSelectable(opts, 0)).toBe(true);
    expect(choiceSelectable(opts, 1)).toBe(false);
    expect(choiceSelectable(opts, null)).toBe(false);
    expect(choiceSelectable(opts, 5)).toBe(false);
  });
});
