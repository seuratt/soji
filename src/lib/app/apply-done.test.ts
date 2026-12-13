import { describe, expect, it } from "vitest";
import { currencyFor, gmtLabel, openQuestions, payRanges, whereAnswer } from "./apply-done";

describe("apply-done", () => {
  it("asks only what is still open", () => {
    expect(openQuestions(null)).toEqual(["where", "work", "pay", "tz"]);
    expect(openQuestions({ country: "PT", workCountries: ["PT"], visaNeed: null, workTypes: ["fulltime"], minPay: { fulltime: "undisclosed" }, tzRange: "h3" })).toEqual([]);
    expect(openQuestions({ country: "PT", workCountries: [], visaNeed: "sponsor", workTypes: ["hourly"], minPay: { fulltime: "undisclosed" }, tzRange: null })).toEqual(["pay", "tz"]);
  });
  it("uses the local currency", () => {
    expect(currencyFor("PT")).toBe("EUR");
    expect(currencyFor("BR")).toBe("BRL");
    expect(currencyFor("MX")).toBe("USD");
    expect(currencyFor(null)).toBe("USD");
  });
  it("pay chips per kind", () => {
    expect(payRanges("fulltime", "EUR")[0]).toEqual({ amount: 1000, period: "MONTH", currency: "EUR" });
    expect(payRanges("hourly", "EUR")[1]).toEqual({ amount: 15, period: "HOUR", currency: "EUR" });
    expect(payRanges("contract", "XYZ")[0].currency).toBe("USD");
  });
  it("where answers", () => {
    expect(whereAnswer("eu", "PT")).toEqual({ workCountries: ["EU"], visaNeed: null });
    expect(whereAnswer("visa", "pt")).toEqual({ workCountries: ["PT"], visaNeed: "sponsor" });
  });
  it("gmt label", () => {
    expect(gmtLabel("Europe/Lisbon", new Date("2026-12-13T12:00:00Z"))).toBe("GMT");
    expect(gmtLabel("Nope/Zone")).toBeNull();
  });
});
