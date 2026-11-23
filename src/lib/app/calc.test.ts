import { describe, expect, it } from "vitest";
import { afterTransfer, annualTax, compareJobs, convert, regimeFor, targetRate } from "./calc";

const rates = { USD: 1, EUR: 0.9, GBP: 0.75 };

describe("convert", () => {
  it("goes through USD and refuses unknown currencies", () => {
    expect(convert(90, "EUR", "USD", rates)).toBeCloseTo(100);
    expect(convert(100, "USD", "GBP", rates)).toBeCloseTo(75);
    expect(convert(1, "XYZ", "USD", rates)).toBeNull();
  });
});

describe("targetRate", () => {
  it("without tax (unmodelled country) = (net*12 + expenses) / (1-fee) / hours", () => {
    const r = targetRate({ netMonthly: 2000, hoursPerWeek: 20, vacationWeeks: 4, expensesMonthly: 100, feePct: 5, country: "ZZ", currency: "EUR" }, rates)!;
    expect(r.taxModelled).toBe(false);
    expect(r.hoursPerYear).toBe(960);
    expect(r.grossYear).toBeCloseTo((24000 + 1200) / 0.95, 0);
    expect(r.hourly).toBeCloseTo(r.grossYear / 960, 6);
    expect(r.hourlyUsd).toBeCloseTo(r.hourly / 0.9, 6);
  });
  it("with a modelled country the result covers the estimated tax", () => {
    const r = targetRate({ netMonthly: 2000, hoursPerWeek: 30, vacationWeeks: 4, expensesMonthly: 0, feePct: 0, country: "PT", currency: "EUR" }, rates)!;
    expect(r.taxModelled).toBe(true);
    expect(r.taxYear).toBeGreaterThan(0);
    // Net is reached within one cent a year.
    expect(r.grossYear - r.taxYear - r.feesYear - r.expensesYear).toBeGreaterThanOrEqual(24000 - 0.01);
    expect(r.grossYear - r.taxYear).toBeLessThan(24000 + 1);
  });
  it("tax grows with income (needed by the bisection)", () => {
    const reg = regimeFor("PT");
    expect(annualTax(60000, reg)).toBeGreaterThan(annualTax(20000, reg));
  });
  it("no hours → null", () => {
    expect(targetRate({ netMonthly: 1, hoursPerWeek: 0, vacationWeeks: 0, expensesMonthly: 0, feePct: 0, country: "PT", currency: "EUR" }, rates)).toBeNull();
  });
});

describe("compareJobs", () => {
  it("ranks by net hourly in the base currency", () => {
    const r = compareJobs(
      [
        { id: "a", label: "A", rate: 20, currency: "USD", hoursPerWeek: 10, feePct: 0 },
        { id: "b", label: "B", rate: 20, currency: "EUR", hoursPerWeek: 10, feePct: 10 },
        { id: "c", label: "C", rate: 50, currency: "XYZ", hoursPerWeek: 10, feePct: 0 },
      ],
      "EUR",
      rates,
    );
    expect(r.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(r[0]!.netHourly).toBeCloseTo(18);
    expect(r[1]!.netHourly).toBeCloseTo(18);
    expect(r[0]!.netMonthly).toBeCloseTo(18 * 10 * (52 / 12));
    expect(r[2]!.netHourly).toBeNull();
  });
});

describe("afterTransfer", () => {
  it("applies percent and fixed fee before converting", () => {
    const r = afterTransfer(1000, "USD", "EUR", rates, 2, 5);
    expect(r.netSource).toBeCloseTo(975);
    expect(r.received).toBeCloseTo(877.5);
  });
});
