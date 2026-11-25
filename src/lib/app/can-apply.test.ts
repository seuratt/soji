import { describe, expect, it } from "vitest";
import { canApply } from "./eligibility";

/** One rule for every App screen (audit 2026-11-25 C1, Pedro: "misto"). */
const ptProfile = { country: "PT", workAuth: [], languages: [{ code: "pt" }, { code: "en" }] };
const rules = (r: Record<string, unknown>) => ({ applicationRules: { source: "https://example.com/rules", checkedAt: "2026-11-20", ...r } });

describe("canApply", () => {
  it("worldwide ad without reviewed platform rules → ok, with the unreviewed conditions as notes", () => {
    const e = canApply({ location: "Worldwide", remote: true, languages: [], meta: null }, ptProfile);
    expect(e.status).toBe("ok");
    expect(e.notes).toEqual(["authorization", "signup", "payment"]);
  });

  it("reviewed rules that exclude the person's country → no, even when the ad says worldwide", () => {
    const e = canApply({ location: "Worldwide", remote: true, languages: [], meta: rules({ excluded: ["PT"] }) }, ptProfile);
    expect(e.status).toBe("no");
    expect(e.reasons).toContainEqual({ kind: "rules_excluded", country: "PT" });
  });

  it("reviewed residence list wins over the ad and means where you live: a PT work permit does not make a BR resident eligible", () => {
    const job = { location: "Worldwide", remote: true, languages: [], meta: rules({ residence: ["PT"] }) };
    expect(canApply(job, ptProfile).status).toBe("ok");
    expect(canApply(job, { ...ptProfile, country: "BR" }).status).toBe("no");
    expect(canApply(job, { ...ptProfile, country: "BR", workAuth: [{ country: "PT", status: "authorized" }] }).status).toBe("no");
    expect(canApply(job, { ...ptProfile, country: null, workAuth: [{ country: "PT", status: "authorized" }] }).status).toBe("check");
  });

  it("reviewed signup or payout countries that leave the person out → no", () => {
    const signup = { location: "Worldwide", remote: true, languages: [], meta: rules({ signupCountries: ["US", "GB"] }) };
    const payout = { location: "Worldwide", remote: true, languages: [], meta: rules({ payoutCountries: ["US"] }) };
    expect(canApply(signup, ptProfile).status).toBe("no");
    expect(canApply(payout, ptProfile).status).toBe("no");
  });

  it("fully reviewed rules that include the person → ok with no notes left", () => {
    const job = { location: "Worldwide", remote: true, languages: [], meta: rules({ authorization: null, signupCountries: ["PT"], payoutCountries: ["PT", "BR"] }) };
    const e = canApply(job, ptProfile);
    expect(e.status).toBe("ok");
    expect(e.notes).toEqual([]);
  });

  it("reviewed language the person does not speak → check (English is never a block)", () => {
    const de = { location: "Worldwide", remote: true, languages: [], meta: rules({ languages: ["de", "en"] }) };
    expect(canApply(de, ptProfile).status).toBe("check");
    expect(canApply(de, ptProfile).reasons).toContainEqual({ kind: "language_missing", language: "de" });
    expect(canApply({ ...de, meta: rules({ languages: ["en"] }) }, ptProfile).status).toBe("ok");
  });

  it("employer roles (Tech & Startups) carry no platform notes: there is no platform sign-up or payout to confirm", () => {
    const e = canApply({ location: "Portugal, Spain", remote: true, languages: [], meta: null }, ptProfile, { platform: false });
    expect(e.status).toBe("ok");
    expect(e.notes).toEqual([]);
  });
});
