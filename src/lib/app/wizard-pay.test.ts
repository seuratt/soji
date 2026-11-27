import { describe, expect, it } from "vitest";
import { asMinPay, asPayMin, convertPeriod, hourlyUsd, payBelow, PAY_FORMATS } from "./wizard-pay";

describe("APP-546 C · minimum pay per kind of work", () => {
  it("each kind only in its own formats", () => {
    expect(PAY_FORMATS.fulltime).toEqual(["YEAR", "MONTH"]);
    expect(PAY_FORMATS.hourly).toEqual(["HOUR"]);
    expect(asPayMin("fulltime", { amount: 30000, period: "YEAR", currency: "EUR" })).toEqual({ amount: 30000, period: "YEAR", currency: "EUR" });
    expect(asPayMin("fulltime", { amount: 15, period: "HOUR", currency: "EUR" })).toBeNull();
    expect(asPayMin("hourly", { amount: 15, period: "MONTH", currency: "USD" })).toBeNull();
    expect(asPayMin("parttime", { amount: 120, period: "DAY", currency: "EUR" })).toEqual({ amount: 120, period: "DAY", currency: "EUR" });
    expect(asPayMin("contract", "undisclosed")).toBe("undisclosed");
    expect(asPayMin("hourly", { amount: -5, period: "HOUR", currency: "USD" })).toBeNull();
    expect(asPayMin("hourly", { amount: 20, period: "HOUR", currency: "XYZ" })).toBeNull();
  });
  it("asMinPay keeps only valid kinds", () => {
    expect(asMinPay({ fulltime: { amount: 2000, period: "MONTH", currency: "EUR" }, bogus: 1, hourly: { amount: 0, period: "HOUR", currency: "USD" } })).toEqual({ fulltime: { amount: 2000, period: "MONTH", currency: "EUR" } });
    expect(asMinPay(null)).toEqual({});
    expect(asMinPay([1, 2])).toEqual({});
  });
  it("only exact period conversions (year ↔ month)", () => {
    expect(convertPeriod(24000, "YEAR", "MONTH")).toBe(2000);
    expect(convertPeriod(2000, "MONTH", "YEAR")).toBe(24000);
    expect(convertPeriod(100, "DAY", "MONTH")).toBeNull();
    expect(convertPeriod(20, "HOUR", "DAY")).toBeNull();
  });
  it("below only when every shared kind with a comparable minimum falls short; never across currencies", () => {
    const mins = asMinPay({ fulltime: { amount: 30000, period: "YEAR", currency: "EUR" }, hourly: { amount: 20, period: "HOUR", currency: "USD" } });
    expect(payBelow({ min: 1800, max: 2200, period: "MONTH", currency: "EUR" }, ["fulltime"], mins)).toEqual({ kind: "fulltime", min: { amount: 30000, period: "YEAR", currency: "EUR" }, top: 26400, period: "YEAR" });
    // The top of the range reaches the minimum: not below.
    expect(payBelow({ min: 2000, max: 2600, period: "MONTH", currency: "EUR" }, ["fulltime"], mins)).toBeNull();
    // Other currency or no period stated: nothing is claimed.
    expect(payBelow({ min: 1000, max: 1500, period: "MONTH", currency: "USD" }, ["fulltime"], mins)).toBeNull();
    expect(payBelow({ min: 10, max: 15, period: null, currency: "USD" }, ["hourly"], mins)).toBeNull();
    expect(payBelow({ min: 10, max: 15, period: "HOUR", currency: "USD" }, ["hourly"], mins)?.kind).toBe("hourly");
    // A kind without a minimum, or "undisclosed", is not compared.
    expect(payBelow({ min: 10, max: 15, period: "HOUR", currency: "USD" }, ["contract"], mins)).toBeNull();
    expect(payBelow({ min: 10, max: 15, period: "HOUR", currency: "USD" }, ["hourly"], asMinPay({ hourly: "undisclosed" }))).toBeNull();
    // Unknown kinds: nothing to compare.
    expect(payBelow({ min: 10, max: 15, period: "HOUR", currency: "USD" }, null, mins)).toBeNull();
  });
  it("hourly minimum feeds minHourlyUsd only in USD", () => {
    expect(hourlyUsd(asMinPay({ hourly: { amount: 18, period: "HOUR", currency: "USD" } }))).toBe(18);
    expect(hourlyUsd(asMinPay({ hourly: { amount: 18, period: "HOUR", currency: "EUR" } }))).toBeUndefined();
    expect(hourlyUsd(asMinPay({ hourly: "undisclosed" }))).toBeNull();
    expect(hourlyUsd({})).toBeUndefined();
  });
});
