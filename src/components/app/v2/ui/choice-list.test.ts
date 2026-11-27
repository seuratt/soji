import { describe, expect, it } from "vitest";
import { choiceStep, toggleChoice } from "./choice-list";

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
