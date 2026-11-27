import { describe, expect, it } from "vitest";
import { moveFocusButton, removeFocusTarget } from "./use-reorder";

describe("useReorder focus rules (APP-532 D QA I1/I2)", () => {
  it("keeps focus on the same move button, or the other one at the edge", () => {
    expect(moveFocusButton(1, 4, "up")).toBe("up");
    expect(moveFocusButton(0, 4, "up")).toBe("down");
    expect(moveFocusButton(2, 4, "down")).toBe("down");
    expect(moveFocusButton(3, 4, "down")).toBe("up");
  });

  it("after a remove: next item, else previous, else none (the caller's fallback)", () => {
    expect(removeFocusTarget(["a", "b", "c"], 1)).toBe("c");
    expect(removeFocusTarget(["a", "b", "c"], 2)).toBe("b");
    expect(removeFocusTarget(["a"], 0)).toBeNull();
  });
});
