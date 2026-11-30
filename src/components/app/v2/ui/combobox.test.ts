import { describe, expect, it } from "vitest";
import { comboboxEnter } from "./combobox";

describe("comboboxEnter (V9 QA M2)", () => {
  it("picks the highlighted option when the list is open", () => {
    expect(comboboxEnter(true, true, true)).toBe("pick");
    expect(comboboxEnter(true, true, false)).toBe("pick");
  });
  it("with no option highlighted, calls onEnter instead of submitting the form (never advances a wizard step)", () => {
    expect(comboboxEnter(true, false, true)).toBe("enter");
    expect(comboboxEnter(false, true, true)).toBe("enter");
  });
  it("without onEnter keeps the browser default", () => {
    expect(comboboxEnter(false, false, false)).toBe("default");
  });
});
