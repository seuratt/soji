import { describe, expect, it } from "vitest";
import { calcLimit, calcValue } from "./calc-input";
import { FEE_MAX_PCT, afterTransfer, compareJobs, targetRate } from "./calc";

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
    expect(calcValue("31", "fx-fee", "pt")).toBeNull();
    expect(calcValue("-5", "t-exp", "pt")).toBeNull();
  });
  it("finds the limits of numbered fields", () => {
    expect(calcLimit("j-f-2")).toEqual([0, 30]);
    expect(calcLimit("unknown")).toBeUndefined();
  });
});

describe("fee fields accept only what the formulas count (04/12)", () => {
  const rates = { USD: 1, EUR: 0.9 };
  it("every fee field stops at FEE_MAX_PCT = 30", () => {
    expect(FEE_MAX_PCT).toBe(30);
    for (const id of ["t-fee", "j-f-0", "j-f-7", "fx-fee"]) {
      expect(calcLimit(id), id).toEqual([0, FEE_MAX_PCT]);
      expect(calcValue("30", id, "pt"), id).toBe(30);
      expect(calcValue("30,5", id, "pt"), id).toBeNull();
      expect(calcValue("30.01", id, "en"), id).toBeNull();
      expect(calcValue("50", id, "en"), id).toBeNull();
    }
  });
  it("the formulas still count 30 as the most (so the highest accepted value is the highest counted one)", () => {
    const t = (feePct: number) => targetRate({ netMonthly: 2000, hoursPerWeek: 30, vacationWeeks: 4, expensesMonthly: 100, feePct, country: "", currency: "EUR" }, rates)!.hourly;
    expect(t(29)).toBeLessThan(t(30));
    expect(t(40)).toBeCloseTo(t(30), 6);
    const j = (feePct: number) => compareJobs([{ id: "a", label: "A", rate: 20, currency: "USD", hoursPerWeek: 20, feePct }], "USD", rates)[0]!.netHourly;
    expect(j(30)).toBeCloseTo(14, 6);
    expect(j(40)).toBeCloseTo(14, 6);
    expect(afterTransfer(1000, "USD", "USD", rates, 30, 5).netSource).toBe(695);
    expect(afterTransfer(1000, "USD", "USD", rates, 45, 5).netSource).toBe(695);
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
