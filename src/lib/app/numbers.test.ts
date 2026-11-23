import { describe, expect, it } from "vitest";
import { parsePositive, parseUserNumber } from "./numbers";

describe("parseUserNumber (QA B-03)", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["1 234,5", 1234.5],
    ["€ 30", 30],
    ["1.234.567", 1234567],
    ["1,234,567", 1234567],
    ["2.000,50", 2000.5],
    ["-15", -15],
  ])("%s → %s", (raw, n) => expect(parseUserNumber(raw)).toBe(n));
  it.each(["1e3", "abc", "", "1,2,3", "1..2"])("rejects %s", (raw) => expect(parseUserNumber(raw)).toBeNull());
  it("parsePositive caps and rejects zero", () => {
    expect(parsePositive("0")).toBeNull();
    expect(parsePositive("1e12")).toBeNull();
    expect(parsePositive("20000000")).toBeNull();
    expect(parsePositive("250")).toBe(250);
  });
});
