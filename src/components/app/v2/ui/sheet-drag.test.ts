import { describe, expect, it } from "vitest";
import { sheetDragDecision, sheetScrimOpacity } from "./sheet-drag";

describe("sheetDragDecision (motion M14)", () => {
  it("closes past a third of the height or on a fast flick, springs back otherwise", () => {
    expect(sheetDragDecision(300, 600, 800)).toBe("close");
    expect(sheetDragDecision(120, 100, 800)).toBe("close"); // 1.2 px/ms flick
    expect(sheetDragDecision(120, 600, 800)).toBe("back");
    expect(sheetDragDecision(3, 50, 800)).toBe("tap");
  });

  it("fades the scrim with the drag", () => {
    expect(sheetScrimOpacity(0, 800)).toBe(1);
    expect(sheetScrimOpacity(400, 800)).toBe(0.5);
    expect(sheetScrimOpacity(1200, 800)).toBe(0);
    expect(sheetScrimOpacity(100, 0)).toBe(1);
  });
});
