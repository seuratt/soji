import { describe, expect, it } from "vitest";
import { finishVisa, softenEligBlock, softenVisaBlock } from "./row-facets";
import { jobFacets } from "./job-filters";
import { workRights, type VisaStatus } from "./visa-status";
import { visaRowText } from "./visa-text";

const sponsorsGB: VisaStatus = { state: "sponsors", country: "GB", sources: [{ kind: "register", register: "uk_sponsors", country: "GB", date: "2026-11-30" }] };

describe("APP-553 round 2 I11 · a visa the company sponsors is not a 'não podes'", () => {
  it("office country covered by the sponsorship stops blocking; language keeps blocking", () => {
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "office_country", blocking: true, countries: ["GB"] }] }, sponsorsGB, null)).toEqual({ eligible: true, reasons: [{ code: "office_country", blocking: false, countries: ["GB"] }] });
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "office_country", blocking: true, countries: ["US"] }] }, sponsorsGB, null).eligible).toBe(false);
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "workplace", blocking: true }] }, sponsorsGB, null).eligible).toBe(false);
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "office_country", blocking: true, countries: ["GB"] }] }, { ...sponsorsGB, state: "no" }, "no").eligible).toBe(false);
    // Round 3: a remote role restricted to other countries keeps blocking; an older "no sponsorship" fact does not.
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "remote_region", blocking: true, countries: ["GB"] }] }, sponsorsGB, "yes").eligible).toBe(false);
    expect(softenVisaBlock({ eligible: false, reasons: [{ code: "office_country", blocking: true, countries: ["US"] }, { code: "no_sponsorship", blocking: true, countries: ["US"] }] }, { ...sponsorsGB, country: "US", only: undefined }, null).eligible).toBe(true);
  });
  it("canApply 'country_no' alone → check; a missing language or excluded country stays", () => {
    const elig = { status: "no" as const, reasons: [{ kind: "country_no" as const, allowed: ["GB", "SE"] }], excerpt: null, notes: [] };
    expect(softenEligBlock(elig, sponsorsGB, null).status).toBe("check");
    expect(softenEligBlock({ ...elig, reasons: [{ kind: "country_no" as const, allowed: ["GB"] }] }, sponsorsGB, "yes").status).toBe("no");
    expect(softenEligBlock({ ...elig, reasons: [...elig.reasons, { kind: "rules_excluded" as const, country: "BR" }] }, sponsorsGB, null).status).toBe("no");
  });
});

describe("APP-553 round 2 R6 · a register covers its own country only", () => {
  it("multi-country role with a UK register: tag and panel name the UK, the others have no data", () => {
    const facets = { ...jobFacets({ title: "Account Executive", company: "Spotify", countries: ["GB"], modes: ["onsite"], kinds: null, ad: null }), reg: true, allCountries: ["GB", "US", "CA"] };
    const r = finishVisa({ source: "world", company: "Spotify", facets }, workRights({ nationalities: ["BR"] }), () => []);
    expect(r.visa).toMatchObject({ state: "sponsors", only: "GB", others: ["US", "CA"] });
    const t = visaRowText(r.visa, "pt")!;
    expect(t.short).toBe("Patrocina · UK");
    expect(t.text).toBe("Patrocina · Reino Unido");
    expect(t.label).toContain("Reino Unido");
  });
  it("single-country role: the plain tag", () => {
    const facets = { ...jobFacets({ title: "x", company: "Monzo Bank", countries: ["GB"], modes: ["onsite"], kinds: null, ad: null }), reg: true };
    const r = finishVisa({ source: "world", company: "Monzo Bank", facets }, workRights({ nationalities: ["BR"] }), () => []);
    expect(r.visa?.only).toBeUndefined();
    expect(visaRowText(r.visa, "pt")!.text).toBe("Visto · patrocina");
  });
});
