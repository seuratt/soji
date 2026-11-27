import { describe, expect, it } from "vitest";
import { parseMoneyInput } from "./format";

const table: [string, string, number | null][] = [
  // pt / es
  ["pt", "1.500,50", 1500.5],
  ["pt", "1500,5", 1500.5],
  ["pt", "1 500", 1500],
  ["pt", "1 500,00 €", 1500],
  ["pt", "1.500", 1500],
  ["pt", "1.234.567,89", 1234567.89],
  ["pt", "12.5", 12.5],
  ["pt", "12,50", 12.5],
  ["pt", "0,5", 0.5],
  ["pt", "1,500.50", 1500.5],
  ["pt", "1e3", null],
  ["pt", "1,5,0", null],
  ["pt", "1.50.0", null],
  ["pt", "12.345,678", null],
  ["pt", "-10", null],
  ["pt", "abc", null],
  ["pt", "", null],
  ["pt", ",", null],
  ["es", "2.000", 2000],
  ["es", "2.000,25", 2000.25],
  // en
  ["en", "1,500.50", 1500.5],
  ["en", "1500.5", 1500.5],
  ["en", "2,000", 2000],
  ["en", "1 500", 1500],
  ["en", "12,5", 12.5],
  ["en", "1,234,567.89", 1234567.89],
  ["en", "1.500,50", 1500.5],
  ["en", "12.345", null],
  ["en", "1,50,0", null],
  ["en", "1e3", null],
];

describe("parseMoneyInput (APP-526 QA I1)", () => {
  for (const [l, raw, want] of table) it(`${l} ${JSON.stringify(raw)} → ${want}`, () => expect(parseMoneyInput(raw, l)).toBe(want));

  it("negatives only when allowed; max and decimals limits", () => {
    expect(parseMoneyInput("-12,5", "pt", { allowNegative: true })).toBe(-12.5);
    expect(parseMoneyInput("−12,5", "pt", { allowNegative: true })).toBe(-12.5);
    expect(parseMoneyInput("20.000.000", "pt")).toBeNull();
    expect(parseMoneyInput("20.000.000", "pt", { max: 1e9 })).toBe(20000000);
    expect(parseMoneyInput("1,2345", "pt", { maxDecimals: 4 })).toBe(1.2345);
  });
});
