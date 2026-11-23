import { describe, expect, it } from "vitest";
import { countryFromHeaders, regionalEligible, regionalPrice } from "./regions";

describe("regional pricing", () => {
  it("halves each group's price", () => {
    expect(regionalPrice({ month: 1900, year: 19000 })).toEqual({ month: 900, year: 9000 });
    expect(regionalPrice({ month: 2400, year: 24000 })).toEqual({ month: 1200, year: 12000 });
    expect(regionalPrice({ month: 2900, year: 29000 })).toEqual({ month: 1400, year: 14000 });
  });
  it("profile and IP must agree when both are known", () => {
    expect(regionalEligible("BR", "BR")).toBe(true);
    expect(regionalEligible("BR", "PT")).toBe(false);
    expect(regionalEligible("PT", "BR")).toBe(false);
    expect(regionalEligible("in", null)).toBe(true);
    expect(regionalEligible(null, "NG")).toBe(true);
    expect(regionalEligible(null, null)).toBe(false);
    expect(regionalEligible("US", null)).toBe(false);
  });
  it("reads the CDN country header", () => {
    expect(countryFromHeaders(new Headers({ "x-hcdn-country": "br" }))).toBe("BR");
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "XX" }))).toBeNull();
    expect(countryFromHeaders(new Headers())).toBeNull();
  });
});
