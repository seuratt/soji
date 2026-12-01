import { describe, expect, it } from "vitest";
import { adVisa, visaStatusFor, workRights, type VisaJob } from "./visa-status";

const pt = workRights({ nationalities: ["PT"] });
const br = workRights({ nationalities: ["BR"] });
const state = (job: VisaJob, rights = pt) => visaStatusFor(job, rights)?.state ?? null;

describe("visaStatusFor (APP-553 table)", () => {
  it.each<[string, VisaJob, ReturnType<typeof workRights>, string | null]>([
    ["EU citizen on a German job", { countries: ["DE"], ad: null }, pt, "free"],
    ["EU citizen in Switzerland (free movement)", { countries: ["CH"], ad: null }, pt, "free"],
    ["EU citizen in Norway (EEA)", { countries: ["NO"], ad: "no" }, pt, "free"],
    ["Brazilian on a Portuguese job, ad silent", { countries: ["PT"], ad: null }, br, "unknown"],
    ["Brazilian on a Portuguese job, ad sponsors", { countries: ["PT"], ad: "yes" }, br, "sponsors"],
    ["worldwide remote", { countries: [], worldwide: true, ad: null }, br, "free"],
    ["US job, ad says no sponsorship", { countries: ["US"], ad: "no" }, pt, "no"],
    ["US job, ad says it sponsors", { countries: ["US"], ad: "yes" }, pt, "sponsors"],
    ["US job, H-1B register for the company", { countries: ["US"], ad: null, registers: [{ register: "us_h1b", country: "US", date: "2023", count: 120 }] }, pt, "sponsors"],
    ["register of another country does not count", { countries: ["US"], ad: null, registers: [{ register: "uk_sponsors", country: "GB", date: "2026-11-30" }] }, pt, "unknown"],
    ["ad 'no' wins over a register", { countries: ["GB"], ad: "no", registers: [{ register: "uk_sponsors", country: "GB", date: "2026-11-30" }] }, pt, "no"],
    ["no data about the job's place", { countries: [], ad: "yes" }, pt, null],
    ["one of several offices is workable", { countries: ["US", "IE"], ad: "no" }, pt, "free"],
  ])("%s", (_name, job, rights, want) => {
    expect(state(job, rights)).toBe(want);
  });

  it("no nationality nor authorisation → no state (no tag)", () => {
    expect(workRights({})).toBeNull();
    expect(workRights({ nationalities: [], workAuth: [] })).toBeNull();
    expect(visaStatusFor({ countries: ["DE"], ad: null }, workRights(null))).toBeNull();
  });

  it("free movement only for citizens, not for a residence permit", () => {
    const permit = workRights({ nationalities: ["BR"], workAuth: [{ country: "PT", status: "permit" }] });
    expect(state({ countries: ["PT"], ad: null }, permit)).toBe("free");
    expect(state({ countries: ["ES"], ad: null }, permit)).toBe("unknown");
  });

  it("region tokens in workCountries expand", () => {
    expect(state({ countries: ["FR"], ad: null }, workRights({ workCountries: ["EU"] }))).toBe("free");
  });

  it("sources say where the state comes from", () => {
    const s = visaStatusFor({ countries: ["US"], ad: "yes", registers: [{ register: "us_h1b", country: "US", date: "2023", count: 12 }] }, pt)!;
    expect(s.sources).toEqual([{ kind: "ad", says: "yes" }, { kind: "register", register: "us_h1b", country: "US", date: "2023", count: 12 }]);
    expect(s.country).toBe("US");
  });

  it("adVisa normalises APP-547 and Worldwide values", () => {
    expect([adVisa("YES"), adVisa("no"), adVisa("UNKNOWN"), adVisa(null)]).toEqual(["yes", "no", null, null]);
  });
});
