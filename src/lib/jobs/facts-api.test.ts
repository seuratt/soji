import { describe, expect, it } from "vitest";
import { jobFactsInputSchema, sojiFactsAfterWrite } from "./facts-api";

const row = { location: "Worldwide", remote: true, contractType: "CONTRACT" as const, salaryMin: 20, salaryMax: 30, salaryCurrency: "USD" };

describe("publish API facts input (backwards compatible)", () => {
  it("absent and null are valid", () => {
    expect(jobFactsInputSchema.safeParse(undefined).success).toBe(true);
    expect(jobFactsInputSchema.safeParse(null).success).toBe(true);
  });
  it("valid values", () => {
    const r = jobFactsInputSchema.safeParse({ employmentTypes: ["FULL_TIME"], workplace: ["HYBRID", "ONSITE"], visaSponsorship: "YES", salaryPeriod: "YEAR", remoteRegions: ["PT", "worldwide"], timezoneOverlap: { hours: 4, zones: ["CET"] } });
    expect(r.success).toBe(true);
  });
  it.each([
    [{ employmentTypes: ["SOMETIMES"] }],
    [{ employmentTypes: [] }],
    [{ workplace: ["MOON"] }],
    [{ visaSponsorship: "MAYBE" }],
    [{ remoteRegions: ["portugal"] }],
    [{ timezoneOverlap: { hours: 30, zones: [] } }],
    [{ unknownField: true }],
  ])("rejects %j", (input) => expect(jobFactsInputSchema.safeParse(input).success).toBe(false));
});

describe("sojiFactsAfterWrite", () => {
  it("no input: catalogue defaults HOURLY + REMOTE", () => {
    const f = sojiFactsAfterWrite(row, "Rate answers.", undefined);
    expect(f.employmentTypes).toEqual(["HOURLY"]);
    expect(f.workplace).toEqual(["REMOTE"]);
    expect(f.api).toBeUndefined();
  });
  it("input is stored and survives a later update without facts", () => {
    const first = sojiFactsAfterWrite(row, "x", { employmentTypes: ["PART_TIME"], visaSponsorship: "NO" });
    expect(first.api).toEqual({ employmentTypes: ["PART_TIME"], visaSponsorship: "NO" });
    const later = sojiFactsAfterWrite({ ...row, facts: first }, "y", undefined);
    expect(later.employmentTypes).toEqual(["PART_TIME"]);
    expect(later.visaSponsorship).toBe("NO");
  });
  it("partial input merges; null clears", () => {
    const first = sojiFactsAfterWrite(row, "x", { employmentTypes: ["PART_TIME"] });
    const merged = sojiFactsAfterWrite({ ...row, facts: first }, "x", { workplace: ["HYBRID"] });
    expect(merged.api).toEqual({ employmentTypes: ["PART_TIME"], workplace: ["HYBRID"] });
    const cleared = sojiFactsAfterWrite({ ...row, facts: merged }, "x", null);
    expect(cleared.api).toBeUndefined();
    expect(cleared.employmentTypes).toEqual(["HOURLY"]);
  });
});
