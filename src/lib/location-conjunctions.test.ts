import { describe, expect, it } from "vitest";
import { describeLocation } from "./location";
import { openToCountry } from "./pay-index";

/** QA D5a F5-1: the catalogue writes eligibility lists with "or" and "and"; every listed country must match. */
describe("location lists with or/and", () => {
  const cc = (loc: string) => describeLocation(loc, true, "en").countries;
  it("splits the real catalogue strings", () => {
    expect(cc("United States or Canada")).toEqual(["United States", "Canada"]);
    expect(cc("United States, United Kingdom, or Canada")).toEqual(["United States", "United Kingdom", "Canada"]);
    const eu = cc("United States, United Kingdom, Europe, or Australia");
    expect(eu).toContain("Australia");
    expect(eu).toContain("Portugal");
    expect(cc("Spain and Portugal")).toEqual(["Spain", "Portugal"]);
  });
  it("keeps names and regions that contain 'and'", () => {
    expect(cc("Trinidad and Tobago")).toEqual(["Trinidad and Tobago"]);
    expect(cc("Bosnia and Herzegovina")).toEqual(["Bosnia and Herzegovina"]);
    expect(cc("Latin America and the Caribbean")).toContain("Jamaica");
    expect(cc("United States (selected states) or Canada")).toEqual(["United States", "Canada"]);
  });
  it("country pages count both countries", () => {
    for (const iso of ["US", "CA"]) expect(openToCountry({ location: "United States or Canada", remote: true }, iso)).toBe(true);
    expect(openToCountry({ location: "United States, United Kingdom, or Canada", remote: true }, "CA")).toBe(true);
    expect(openToCountry({ location: "United States or Canada", remote: true }, "MX")).toBe(false);
    expect(describeLocation("Worldwide", true, "en").worldwide).toBe(true);
    expect(describeLocation("Toronto, Canada", false, "en").countries).toEqual([]);
  });
});

describe("'The job is in' phrases (QA D2 F-2)", async () => {
  const { inCountries } = await import("./country-phrases");
  it("uses each language's article and lists every office country", () => {
    expect(inCountries(["US"], "en")).toBe("in the US");
    expect(inCountries(["US"], "pt")).toBe("nos Estados Unidos");
    expect(inCountries(["US"], "es")).toBe("en Estados Unidos");
    expect(inCountries(["US"], "fr")).toBe("aux États-Unis");
    expect(inCountries(["GB", "US"], "en")).toBe("in the UK and in the US");
    expect(inCountries(["GB", "US"], "pt")).toBe("no Reino Unido e nos Estados Unidos");
    expect(inCountries(["EE"], "pt")).toBeNull();
    expect(inCountries(["IN"], "hi")).toMatch(/में$/);
  });
});
