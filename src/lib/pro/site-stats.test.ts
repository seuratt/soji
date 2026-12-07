import { describe, expect, it } from "vitest";
import { roughFigure } from "./site-stats";

describe("roughFigure", () => {
  it("rounds down and marks it with +", () => {
    expect(roughFigure(7_834_385, "en")).toBe("7.8M+");
    expect(roughFigure(7_834_385, "pt")).toBe("7,8 M+");
    expect(roughFigure(23_572, "es")).toBe("23 mil+");
    expect(roughFigure(1_249, "en")).toBe("1.2K+");
  });
  it("keeps an exact small number and marks lower bounds", () => {
    expect(roughFigure(774, "en")).toBe("774");
    expect(roughFigure(774, "en", true)).toBe("774+");
  });
  it("never rounds up in compact notation (hi lakh/crore)", () => {
    expect(roughFigure(125_000, "hi")?.replace(/\s/g, " ")).toBe("1.2 लाख+");
    expect(roughFigure(12_600_000, "hi")?.replace(/\s/g, " ")).toBe("1.2 क॰+");
  });
  it("leaves 0 out", () => {
    expect(roughFigure(0, "pt")).toBeNull();
  });
});
