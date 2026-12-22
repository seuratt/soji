import { describe, expect, it } from "vitest";
import { PRIORITY_COUNTRY_HUBS, countryFactsLine, countryIndexedIn, countryIndexing } from "./country-hubs";
import { getCountryFacet } from "./job-facets";

describe("country page indexing", () => {
  it("indexes any country in every language once 3 roles are specific to it", () => {
    expect(countryIndexing("brazil", 3, 3)).toBe("all");
    expect(countryIndexing("nigeria", 5, 200)).toBe("all");
    expect(countryIndexedIn("all", "pt")).toBe(true);
  });
  it("indexes a priority market in English only, on the roles that accept it", () => {
    const mode = countryIndexing("nigeria", 1, 219);
    expect(mode).toBe("en");
    expect(countryIndexedIn(mode, "en")).toBe(true);
    for (const l of ["pt", "es", "fr", "de", "it", "hi"]) expect(countryIndexedIn(mode, l)).toBe(false);
    expect(countryIndexing("philippines", 0, 2)).toBe("none");
  });
  it("keeps every other thin country out", () => {
    expect(countryIndexing("indonesia", 2, 219)).toBe("none");
    expect(countryIndexedIn("none", "en")).toBe(false);
  });
  it("lists only real country pages", () => {
    for (const s of PRIORITY_COUNTRY_HUBS) expect(getCountryFacet(s)).toBeDefined();
  });
});

describe("country facts line", () => {
  it("counts by platform and splits worldwide from country roles", () => {
    const open = [{ company: "Micro1" }, { company: "micro1" }, { company: "Cincinnatus LLC (via Mercor)" }];
    expect(countryFactsLine("Nigeria", open, 1)).toBe(
      "3 open AI training roles accept applicants from Nigeria today: 2 are open worldwide and 1 names Nigeria or its region. By platform: Micro1 (2), Mercor (1).",
    );
    expect(countryFactsLine("Nigeria", open, 0)).toContain("3 are open worldwide. By platform");
  });
});
