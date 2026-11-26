import { describe, expect, it } from "vitest";
import { countFilterLabel } from "./count-filters";

describe("CountFilters (APP-519)", () => {
  it("names each item label first, then the count", () => {
    expect(countFilterLabel({ label: "Guardada", count: 3 })).toBe("Guardada: 3");
    expect(countFilterLabel({ label: "A trabalhar", count: 0 })).toBe("A trabalhar: 0");
  });
});
