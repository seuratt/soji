import { describe, expect, it } from "vitest";
import { barKind, barView } from "./jobs-toolbar";

describe("Vagas bar · views and toggles (distill 2026-12-13)", () => {
  it("Vagas IA and Remotas read as Todas with their toggle on", () => {
    expect(barView("ai")).toBe("all");
    expect(barView("remote")).toBe("all");
    expect(barKind("ai")).toBe("ai");
    expect(barKind("remote")).toBe("remote");
  });
  it("the three views stay as they are, with no toggle", () => {
    for (const v of ["foryou", "all", "saved"] as const) {
      expect(barView(v)).toBe(v);
      expect(barKind(v)).toBeNull();
    }
  });
});
