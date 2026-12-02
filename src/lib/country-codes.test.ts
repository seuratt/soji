import { describe, expect, it } from "vitest";
import { canonicalCode, canonicalCodes, countryCode, describeLocation, storedCodesOf } from "./location";
import { codesScope, visitorVerdict, aiScope } from "./job-extras/apply-scope";
import { countryList } from "./tech-jobs/queries";
import { countriesFromLocation } from "./cv/market/eligibility";
import { repairRow } from "./country-backfill";
import { openToCountry } from "./pay-index";

/** QA FINAL_2 F-1: Intl names old codes like current ones; a name must give the current code, and stored old codes read as current. */
describe("country codes never come out deprecated", () => {
  it.each([
    ["France", "FR"], ["Russia", "RU"], ["Serbia", "RS"], ["Benin", "BJ"], ["Burkina Faso", "BF"], ["Timor-Leste", "TL"],
    ["Congo - Kinshasa", "CD"], ["Myanmar (Burma)", "MM"], ["Germany", "DE"], ["United Kingdom", "GB"], ["Vietnam", "VN"],
    ["Yemen", "YE"], ["Zimbabwe", "ZW"], ["Vanuatu", "VU"], ["Curaçao", "CW"],
  ])("%s → %s", (name, code) => {
    expect(countryCode(name)).toBe(code);
  });
  it("maps stored old codes to current ones", () => {
    expect(canonicalCode("FX")).toBe("FR");
    expect(canonicalCode("su")).toBe("RU");
    expect(canonicalCode("worldwide")).toBe("worldwide");
    expect(canonicalCodes(["FX", "FR", "DE"])).toEqual(["FR", "DE"]);
    expect(storedCodesOf("FR")).toEqual(["FR", "FX"]);
    expect(storedCodesOf("RS").sort()).toEqual(["CS", "RS", "YU"]);
    expect(countryList(["FX", "GB"])).toEqual(["FR", "GB"]);
  });
  it("France visitors can apply to roles that name France, however it was stored", () => {
    expect(visitorVerdict(codesScope(["FX", "GB"]), "FR")).toBe("yes");
    expect(visitorVerdict(aiScope({ location: "United States, France, or Germany", remote: true }), "FR")).toBe("yes");
    expect(openToCountry({ location: "France", remote: true }, "FR")).toBe(true);
    expect(describeLocation("France", true, "en").countries).toEqual(["France"]);
  });
  it("the market crawler emits current codes only", () => {
    const fr = countriesFromLocation("Remote - France");
    expect(fr).toEqual(["FR"]);
    const ex = countriesFromLocation("Anywhere except France");
    expect(Array.isArray(ex) && ex.includes("FX")).toBe(false);
    expect(Array.isArray(ex) && ex.includes("FR")).toBe(false);
  });
});

describe("backfill of stored rows", () => {
  it("repairs countries, variants, the first country and regions; leaves clean rows alone", () => {
    expect(repairRow({ countries: ["FR", "DE"], country: "FR", regions: ",EU,", variants: null })).toBeNull();
    expect(repairRow({ countries: ["FX", "FR", "ES"], country: "FX", regions: ",EU,", variants: null })).toEqual({ countries: ["FR", "ES"], country: "FR", regions: ",EU,", variants: null });
    expect(repairRow({ countries: '["FX"]', regions: "", variants: [{ location: "Paris", countries: ["FX"], url: "u" }] })).toEqual({ countries: ["FR"], regions: ",EU,", variants: [{ location: "Paris", countries: ["FR"], url: "u" }] });
    expect(repairRow({ countries: ["worldwide"], regions: ",WW,", variants: [{ countries: ["SU"] }] })?.variants).toEqual([{ countries: ["RU"] }]);
  });
});

describe("names Intl does not return (QA FINAL_1 FQ-1)", () => {
  it.each([
    ["Trinidad and Tobago", "TT"], ["Bosnia and Herzegovina", "BA"], ["Antigua and Barbuda", "AG"], ["São Tomé and Príncipe", "ST"],
    ["Turkey", "TR"], ["Türkiye", "TR"], ["Czech Republic", "CZ"], ["Czechia", "CZ"], ["Hong Kong", "HK"], ["South Korea", "KR"],
    ["Republic of Korea", "KR"], ["Ivory Coast", "CI"], ["Côte d'Ivoire", "CI"], ["Cote d’Ivoire", "CI"], ["UAE", "AE"], ["USA", "US"],
    ["Vietnam", "VN"], ["Viet Nam", "VN"], ["Russia", "RU"], ["Russian Federation", "RU"], ["The Netherlands", "NL"], ["England", "GB"],
    ["Myanmar", "MM"], ["Saint Lucia", "LC"], ["The Philippines", "PH"], ["The Gambia", "GM"],
  ])("%s → %s", (name, code) => {
    expect(countryCode(name)).toBe(code);
  });
  it("a name with 'and' stays one country in location lists", () => {
    expect(describeLocation("Trinidad and Tobago or Jamaica", true, "en").countries).toEqual(["Trinidad and Tobago", "Jamaica"]);
    expect(openToCountry({ location: "Turkey, Czech Republic", remote: true }, "CZ")).toBe(true);
  });
});
