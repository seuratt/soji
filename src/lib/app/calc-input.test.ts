import { describe, expect, it } from "vitest";
import { calcLimit, calcValue } from "./calc-input";

describe("calcValue (APP-532 B)", () => {
  it("reads numbers in the account's language", () => {
    expect(calcValue("2.000,50", "t-net", "pt")).toBe(2000.5);
    expect(calcValue("2.000", "t-net", "pt")).toBe(2000);
    expect(calcValue("2,000", "t-net", "en")).toBe(2000);
    expect(calcValue("2,000.50", "t-net", "en")).toBe(2000.5);
    expect(calcValue("12,5", "j-r-3", "es")).toBe(12.5);
  });
  it("refuses junk and out-of-range values", () => {
    expect(calcValue("1e12", "t-net", "en")).toBeNull();
    expect(calcValue("abc", "t-net", "pt")).toBeNull();
    expect(calcValue("0", "t-hours", "pt")).toBeNull();
    expect(calcValue("81", "j-h-1", "pt")).toBeNull();
    expect(calcValue("51", "fx-fee", "pt")).toBeNull();
    expect(calcValue("-5", "t-exp", "pt")).toBeNull();
  });
  it("finds the limits of numbered fields", () => {
    expect(calcLimit("j-f-2")).toEqual([0, 50]);
    expect(calcLimit("unknown")).toBeUndefined();
  });
});

import { fmtPercent } from "./format";
describe("fmtPercent (APP-532 B review)", () => {
  it("formats percentages in the person's language", () => {
    // Whatever spacing the locale's Intl rules use; the decimal separator is the language's one.
    expect(fmtPercent(40.5, "pt")).toMatch(/^40,5\s?%$/);
    expect(fmtPercent(40.5, "en")).toBe("40.5%");
    expect(fmtPercent(13, "es")).toMatch(/^13\s?%$/);
  });
});
