import { describe, expect, it } from "vitest";
import { jobEligibility, matchesTypes, type JobForEligibility } from "./job-eligibility";

const remote = (regions: string[]): JobForEligibility => ({ workplace: ["REMOTE"], locations: [], remoteRegions: regions, visaSponsorship: "UNKNOWN" });
const office = (country: string, visa: JobForEligibility["visaSponsorship"] = "UNKNOWN", kind: "HYBRID" | "ONSITE" = "ONSITE"): JobForEligibility => ({
  workplace: [kind],
  locations: [{ city: "X", country }],
  remoteRegions: [],
  visaSponsorship: visa,
});

describe("jobEligibility", () => {
  it("worldwide or unknown remote regions never block", () => {
    expect(jobEligibility(remote(["worldwide"]), { workCountries: ["PT"] })).toEqual({ eligible: true, reasons: [] });
    expect(jobEligibility(remote([]), { workCountries: ["PT"] })).toEqual({ eligible: true, reasons: [] });
  });
  it("remote restricted to countries: EU token expands", () => {
    expect(jobEligibility(remote(["DE", "FR"]), { workCountries: ["EU"] }).eligible).toBe(true);
    const r = jobEligibility(remote(["US"]), { workCountries: ["PT"] });
    expect(r.eligible).toBe(false);
    expect(r.reasons[0]).toMatchObject({ code: "remote_region", blocking: true, countries: ["US"] });
  });
  it("remote from abroad as contractor turns the region into a hint", () => {
    const r = jobEligibility(remote(["US"]), { workCountries: ["PT"], remoteAbroad: true });
    expect(r.eligible).toBe(true);
    expect(r.reasons).toEqual([{ code: "remote_region", blocking: false, countries: ["US"] }]);
  });
  it("workplace ruled out blocks; unknown job workplace does not", () => {
    expect(jobEligibility(office("PT"), { workplaces: ["REMOTE"], workCountries: ["PT"] }).reasons[0].code).toBe("workplace");
    expect(jobEligibility({ workplace: [], locations: [], remoteRegions: [], visaSponsorship: "UNKNOWN" }, { workplaces: ["REMOTE"] }).eligible).toBe(true);
  });
  it("office in a country the person can work in", () => {
    expect(jobEligibility(office("ES"), { workCountries: ["EU"] }).eligible).toBe(true);
  });
  it("office abroad: blocks without relocation", () => {
    const r = jobEligibility(office("US"), { workCountries: ["PT"], relocate: "no" });
    expect(r.reasons[0]).toMatchObject({ code: "office_country", blocking: true });
  });
  it("relocation with sponsorship: NO blocks, UNKNOWN hints, YES passes", () => {
    const prefs = { workCountries: ["PT"], relocate: "countries" as const, relocateCountries: ["US"], needsSponsorship: true };
    expect(jobEligibility(office("US", "NO"), prefs).reasons[0]).toMatchObject({ code: "no_sponsorship", blocking: true });
    expect(jobEligibility(office("US", "UNKNOWN"), prefs)).toEqual({ eligible: true, reasons: [{ code: "sponsorship_unknown", blocking: false, countries: ["US"] }] });
    expect(jobEligibility(office("US", "YES"), prefs)).toEqual({ eligible: true, reasons: [] });
  });
  it("relocate to other countries only does not cover this office", () => {
    expect(jobEligibility(office("GB"), { workCountries: ["PT"], relocate: "countries", relocateCountries: ["US"] }).reasons[0].code).toBe("office_country");
  });
  it("relocate anywhere without needing a visa", () => {
    expect(jobEligibility(office("GB", "NO"), { workCountries: ["PT"], relocate: "any" }).eligible).toBe(true);
  });
  it("no work countries given: nothing to check against", () => {
    expect(jobEligibility(office("US"), {}).eligible).toBe(true);
  });
});

describe("matchesTypes", () => {
  it("intersects; unknown job type or empty wish list matches", () => {
    expect(matchesTypes({ employmentTypes: ["FULL_TIME"] }, ["FULL_TIME", "HOURLY"])).toBe(true);
    expect(matchesTypes({ employmentTypes: ["HOURLY"] }, ["FULL_TIME"])).toBe(false);
    expect(matchesTypes({ employmentTypes: [] }, ["FULL_TIME"])).toBe(true);
    expect(matchesTypes({ employmentTypes: ["CONTRACT"] }, [])).toBe(true);
  });
});
