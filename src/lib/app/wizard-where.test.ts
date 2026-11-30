import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_STEPS } from "./migration-sql";
import { asCities, asScope, asWorkCountries, authorisedSet, hasEuNationality, moveReason, needsMoveQuestions, profilePrefs, utcOffsetHours } from "./wizard-where";
import { fitReasonTexts } from "./fit-text";
import { WIZARD_V2_COPY } from "./copy-wizard-v2";
import { jobEligibility } from "@/lib/jobs/job-eligibility";
import { EMPTY_FACTS, type JobFacts } from "@/lib/jobs/facts";
import { kindsOf, sortSojiJobs } from "./jobs-feed";
import { forYouCandidates } from "./for-you-pick";

const facts = (f: Partial<JobFacts>): JobFacts => ({ ...EMPTY_FACTS, ...f });

describe("APP-546 B · answers", () => {
  it("cities get coordinates when known and stay by name otherwise", () => {
    const [a, b] = asCities([{ city: "lisbon", country: "pt" }, { city: "Vila Nova de Gaia", country: "PT" }, { city: "Lisboa", country: "PT" }]);
    expect(a).toMatchObject({ city: "Lisboa", country: "PT" });
    expect(a.lat).toBeCloseTo(38.72, 1);
    expect(b).toMatchObject({ city: "Vila Nova de Gaia", country: "PT", lat: null });
    expect(asCities([{ city: "Porto", country: "XX1" }])[0].country).toBe("PT");
  });
  it("scope keeps countries, EU/EEA/Schengen and worldwide; work countries never worldwide", () => {
    expect(asScope(["eu", "worldwide", "de", "Mars", "USA"])).toEqual(["EU", "worldwide", "DE"]);
    expect(asWorkCountries(["worldwide", "EEA", "br"])).toEqual(["EEA", "BR"]);
  });
  it("authorisation: residence + nationalities + regions; EU nationals", () => {
    const set = authorisedSet({ country: "BR", nationalities: ["PT"], workCountries: [] });
    expect(set.has("PT")).toBe(true);
    expect(set.has("DE")).toBe(false);
    expect(authorisedSet({ country: "BR", workCountries: ["EU"] }).has("DE")).toBe(true);
    expect(hasEuNationality(["BR", "IT"])).toBe(true);
    expect(hasEuNationality(["BR", "US"])).toBe(false);
  });
  it("relocation questions for 'abroad' or a city outside the authorisation", () => {
    expect(needsMoveQuestions({ goals: ["abroad"], cities: [], nationalities: [], workCountries: [] })).toBe(true);
    expect(needsMoveQuestions({ goals: [], cities: [{ city: "Toronto", country: "CA" }], country: "PT", nationalities: [], workCountries: ["EU"] })).toBe(true);
    expect(needsMoveQuestions({ goals: [], cities: [{ city: "Madrid", country: "ES" }], country: "PT", nationalities: [], workCountries: ["EU"] })).toBe(false);
  });
  it("UTC offset of an IANA zone", () => {
    expect(utcOffsetHours("UTC")).toBe(0);
    expect(utcOffsetHours("Asia/Kolkata")).toBe(5.5);
    expect(utcOffsetHours("Not/AZone")).toBeNull();
  });
});

describe("APP-546 B · eligibility from the answers", () => {
  const prefs = profilePrefs(
    { country: "PT", nationalities: ["PT"], workCountries: ["EU"], workplaces: ["REMOTE", "HYBRID"], remoteScope: ["EU"], tzRange: "h3", cities: [{ city: "Lisboa", country: "PT" }], maxDistanceKm: 25, visaNeed: "sponsor", relocate: "countries", relocateCountries: ["CA"], remoteAbroad: false },
    "Europe/Lisbon",
  );
  it("nothing answered restricts nothing", () => {
    const r = jobEligibility(facts({ workplace: ["ONSITE"], locations: [{ city: "Austin", country: "US" }] }), profilePrefs({}, null));
    expect(r.eligible).toBe(true);
  });
  it("a workplace they ruled out blocks; unknown facts never block", () => {
    expect(jobEligibility(facts({ workplace: ["ONSITE"] }), prefs).eligible).toBe(false);
    expect(jobEligibility(facts({}), prefs)).toEqual({ eligible: true, reasons: [] });
  });
  it("remote only for the US: blocked without remote abroad, a hint with it", () => {
    const job = facts({ workplace: ["REMOTE"], remoteRegions: ["US"] });
    expect(jobEligibility(job, prefs).eligible).toBe(false);
    const abroad = jobEligibility(job, { ...prefs, remoteAbroad: true });
    expect(abroad.eligible).toBe(true);
    expect(abroad.reasons.map((r) => r.code)).toEqual(["remote_region"]);
  });
  it("remote open to Brazil only, person authorised there but looking at the EU: a scope hint", () => {
    const r = jobEligibility(facts({ workplace: ["REMOTE"], remoteRegions: ["BR"] }), { ...prefs, workCountries: ["PT", "BR"] });
    expect(r.eligible).toBe(true);
    expect(r.reasons.map((x) => x.code)).toEqual(["remote_scope"]);
  });
  it("hybrid in Toronto: would move to Canada but needs a visa → sponsorship decides", () => {
    const ca = facts({ workplace: ["HYBRID"], locations: [{ city: "Toronto", country: "CA" }] });
    expect(jobEligibility({ ...ca, visaSponsorship: "NO" }, prefs).eligible).toBe(false);
    const unknown = jobEligibility(ca, prefs);
    expect(unknown.eligible).toBe(true);
    expect(unknown.reasons.map((r) => r.code)).toContain("sponsorship_unknown");
  });
  it("offices far from the chosen cities get a hint (distance with known cities)", () => {
    const cascais = facts({ workplace: ["HYBRID"], locations: [{ city: "Porto", country: "PT" }] });
    expect(jobEligibility(cascais, prefs).reasons.map((r) => r.code)).toEqual(["far_city"]);
    const lisbon = facts({ workplace: ["HYBRID"], locations: [{ city: "Lisbon", country: "PT" }] });
    expect(jobEligibility(lisbon, prefs).reasons).toEqual([]);
    const near = jobEligibility(lisbon, { ...prefs, cities: [{ city: "Coimbra", country: "PT", lat: 40.2033, lng: -8.4103 }], maxDistanceKm: 100 });
    expect(near.reasons.map((r) => r.code)).toEqual(["far_city"]);
  });
  it("a stated time zone too far away is a hint", () => {
    const pst = facts({ workplace: ["REMOTE"], remoteRegions: ["worldwide"], timezoneOverlap: { hours: 4, zones: ["PST"] } });
    const r = jobEligibility(pst, { ...prefs, tzOffsetHours: 0 });
    expect(r.eligible).toBe(true);
    expect(r.reasons).toEqual([{ code: "timezone", blocking: false, zones: ["PST"], hours: 8 }]);
    expect(jobEligibility(pst, { ...prefs, tzOffsetHours: -6 }).reasons).toEqual([]);
  });
  it("reasons as sentences with country names, blocking first", () => {
    const r = jobEligibility(facts({ workplace: ["HYBRID"], locations: [{ city: "Berlin", country: "DE" }] }), { ...prefs, workCountries: ["PT"], relocate: "no" });
    const t = fitReasonTexts(r.reasons, "pt", WIZARD_V2_COPY.pt.reasons, "Mundo");
    expect(t[0]).toBe("Escritório em Alemanha, onde não indicaste que podes trabalhar");
  });
});

describe("APP-546 B · Vagas order and Para ti", () => {
  const row = (slug: string, extra: object) => ({ slug, score: 80, matched: true, elig: { status: "ok" }, createdAt: "2026-11-27", ...extra });
  it("ruled-out roles go to the end and leave Para ti; notes go after clean fits", () => {
    const rows = [row("blocked", { fit: { eligible: false, reasons: [{ blocking: true }] } }), row("note", { fit: { eligible: true, reasons: [{ blocking: false }] }, score: 84 }), row("clean", {})];
    expect(sortSojiJobs(rows).map((r) => r.slug)).toEqual(["clean", "note", "blocked"]);
    expect(forYouCandidates(rows).map((r) => r.slug)).toEqual(["clean", "note"]);
  });
  it("APP-547 contract types become the wizard's kinds", () => {
    expect(kindsOf(facts({ employmentTypes: ["FULL_TIME", "CONTRACT"] }))).toEqual(["fulltime", "contract"]);
    expect(kindsOf(facts({}))).toBeNull();
  });
});

describe("APP-546 B migration is mirrored in APP_STEPS", () => {
  const read = (p: string) => readFileSync(join(__dirname, "../../../", p), "utf8");
  const statements = (sql: string) =>
    sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  it("every MySQL statement is an idempotent column step, MariaDB-safe; Supabase adds the same with IF NOT EXISTS", () => {
    const st = statements(read("prisma/migrations/20261128180000_profile_wizard_where/migration.sql"));
    expect(st).toHaveLength(12);
    const steps = new Map(APP_STEPS.map((s) => [s.sql.replace(/\s+/g, " ").trim(), s.kind]));
    for (const x of st) expect(steps.get(x)).toBe("column");
    expect(st.join(" ")).not.toMatch(/CAST\(|DEFAULT \(/i);
    const sb = statements(read("prisma/supabase/migrations/20261128180000_profile_wizard_where/migration.sql"));
    expect(sb).toHaveLength(12);
    for (const x of sb) expect(x).toMatch(/ADD COLUMN IF NOT EXISTS/);
  });
});

describe("APP-546 QA I1 · move step reason", () => {
  const br = { goals: [], cities: [], country: "BR", nationalities: ["BR"], workCountries: ["BR"] };
  it("remote scope outside the authorised countries", () => {
    expect(moveReason({ ...br, remoteScope: ["US", "EU"] })).toBe("remote");
    expect(moveReason({ ...br, remoteScope: ["BR"] })).toBeNull();
    expect(moveReason({ ...br, remoteScope: ["worldwide"] })).toBeNull();
    expect(moveReason({ ...br, remoteScope: ["US"], remoteWanted: false })).toBeNull();
    // Goal and cities keep their reasons first.
    expect(moveReason({ ...br, goals: ["abroad"], remoteScope: ["US"] })).toBe("abroad");
    expect(moveReason({ ...br, cities: [{ city: "Lisboa", country: "PT" }], remoteScope: ["US"] })).toBe("cities");
    expect(needsMoveQuestions({ ...br, remoteScope: ["DE"] })).toBe(true);
  });
});
