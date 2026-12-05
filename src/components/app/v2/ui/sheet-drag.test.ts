import { describe, expect, it } from "vitest";
import { sheetDragDecision } from "./sheet-drag";

describe("sheetDragDecision (motion M14)", () => {
  it("closes past a third of the height or on a fast flick, springs back otherwise", () => {
    expect(sheetDragDecision(300, 600, 800)).toBe("close");
    expect(sheetDragDecision(120, 100, 800)).toBe("close"); // 1.2 px/ms flick
    expect(sheetDragDecision(120, 600, 800)).toBe("back");
    expect(sheetDragDecision(3, 50, 800)).toBe("tap");
  });
});
