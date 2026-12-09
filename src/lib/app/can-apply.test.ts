import { describe, expect, it } from "vitest";
import { techDetailScope, visitorVerdict } from "@/lib/job-extras/apply-scope";
import { canApply, explicitAdEligibility, readAdRequirements } from "./eligibility";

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

describe("explicit requirements in the listing", () => {
  const ad = "What you’ll bring\n• Current residence in Japan\n• Registered status as a physician with a current medical license";
  const adRequirements = readAdRequirements(ad);
  const remote = { location: "Worldwide", remote: true, languages: [], meta: null };

  it("uses the listed residence over the remote label or a work permit", () => {
    const profile = { ...ptProfile, workAuth: [{ country: "JP" }] };
    const result = canApply({ ...remote, adRequirements }, profile, { platform: false });
    expect(result).toMatchObject({ status: "no", excerpt: "Current residence in Japan", reasons: [{ kind: "country_no", allowed: ["JP"] }] });
    expect(explicitAdEligibility(adRequirements, "PT")).toMatchObject({ status: result.status, excerpt: result.excerpt });
    expect(visitorVerdict(techDetailScope(["worldwide"], ad), "PT")).toBe("no");
  });

  it("asks the person to verify the licence if the residence is a match", () => {
    expect(canApply({ ...remote, adRequirements }, { ...ptProfile, country: "JP" })).toMatchObject({
      status: "check",
      excerpt: "Registered status as a physician with a current medical license",
      reasons: [{ kind: "country_ok", country: "JP" }, { kind: "credential_check" }],
    });
  });

  it("accepts either explicitly listed country and checks an incomplete applicant profile", () => {
    const job = { ...remote, adRequirements: readAdRequirements("Applicants must reside in Portugal or Brazil.") };
    expect(canApply(job, ptProfile).status).toBe("ok");
    expect(canApply(job, { ...ptProfile, country: "BR" }).status).toBe("ok");
    expect(canApply(job, { ...ptProfile, country: null }).status).toBe("check");
    expect(canApply({ ...remote, adRequirements: readAdRequirements("Residência atual no Japão.") }, ptProfile).status).toBe("no");
  });

  it("keeps ambiguous alternatives open and ignores office locations or preferences", () => {
    const job = { ...remote, adRequirements: readAdRequirements("Must live in Japan or another approved country.") };
    expect(canApply(job, ptProfile).status).toBe("check");
    expect(readAdRequirements("Our company is based in Japan.\nResidence in Japan is preferred.")).toBeUndefined();
    expect(readAdRequirements("Our company is based in Japan.\nBased in Japan preferred.")).toBeUndefined();
  });
});
