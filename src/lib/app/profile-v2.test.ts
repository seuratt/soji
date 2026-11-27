import { describe, expect, it } from "vitest";
import { completeness } from "./profile";
import {
  isHttpUrl,
  monthOrNull,
  nextProfileStep,
  parseWhole,
  PROFILE_STEPS,
  sectionEditable,
  splitList,
  stepDone,
  toggleRole,
  validateCertificates,
  validateEducation,
  validateExperience,
  validateLinks,
  validatePreferences,
  validateWorkAuth,
  type ProfileData,
} from "./profile-v2";

const empty = (): ProfileData => ({
  about: { headline: "", summary: "" },
  experiences: [],
  education: [],
  skills: [],
  certificates: [],
  preferences: { targetRoles: [], targetField: null, minHourlyUsd: null, hoursPerWeek: null, timezones: [], excludedPlatforms: [] },
  eligibility: { country: "", languages: [], workAuth: [], paymentMethods: [] },
  links: [],
});

const full = (): ProfileData => ({
  ...empty(),
  about: { headline: "Avaliadora de IA", summary: "" },
  experiences: [{ title: "Rater", company: "Outlier", startDate: "2024-01", endDate: null, current: true, bullets: [] }],
  education: [{ school: "U. Lisboa", degree: "", field: "", startDate: null, endDate: null }],
  skills: ["a", "b", "c"],
  preferences: { targetRoles: ["ai_rater"], targetField: null, minHourlyUsd: 20, hoursPerWeek: null, timezones: [], excludedPlatforms: [] },
  eligibility: { country: "PT", languages: [{ code: "pt", level: "native" }], workAuth: [], paymentMethods: ["wise"] },
  links: [{ type: "linkedin", url: "https://linkedin.com/in/x" }],
});

/** Same inputs as loadProfile gives completeness(). */
const pct = (d: ProfileData) =>
  completeness({
    headline: d.about.headline,
    country: d.eligibility.country,
    targetRoles: d.preferences.targetRoles,
    languages: d.eligibility.languages,
    paymentMethods: d.eligibility.paymentMethods,
    minHourlyUsd: d.preferences.minHourlyUsd,
    experiences: d.experiences.length,
    skills: d.skills.length,
    education: d.education.length,
    links: d.links,
  });

describe("profile completeness steps (APP-529)", () => {
  it("has the same parts and weights as completeness()", () => {
    expect(PROFILE_STEPS.reduce((s, x) => s + x.weight, 0)).toBe(100);
    // Each step, when it is the only one done, gives exactly its weight.
    const d = full();
    expect(pct(d)).toBe(100);
    for (const s of PROFILE_STEPS) expect(stepDone(s.key, d)).toBe(true);
    expect(pct(empty())).toBe(0);
  });

  it("points to the heaviest missing step the plan can edit", () => {
    expect(nextProfileStep(empty(), true)).toMatchObject({ step: { key: "roles" }, locked: false });
    const d = full();
    d.experiences = [];
    d.preferences.minHourlyUsd = null;
    expect(nextProfileStep(d, true)?.step.key).toBe("experience");
    // Free plan cannot add experience: the rate (editable) comes first.
    expect(nextProfileStep(d, false)).toMatchObject({ step: { key: "rate", section: "preferences", field: "pf-rate" }, locked: false });
  });

  it("free plan with only Pro steps missing gets the heaviest one, locked", () => {
    const d = full();
    d.experiences = [];
    d.links = [];
    expect(nextProfileStep(d, false)).toMatchObject({ step: { key: "experience" }, locked: true });
  });

  it("is null at 100 %", () => {
    expect(nextProfileStep(full(), false)).toBeNull();
  });

  it("free plan edits preferences and eligibility only", () => {
    expect(sectionEditable("preferences", false)).toBe(true);
    expect(sectionEditable("eligibility", false)).toBe(true);
    expect(sectionEditable("about", false)).toBe(false);
    expect(sectionEditable("about", true)).toBe(true);
  });
});

describe("profile editor validation (APP-529)", () => {
  it("experience: a filled row needs a role; end not before start (unless current)", () => {
    expect(validateExperience([{ title: "", company: "Outlier", startDate: null, endDate: null, current: false, bullets: [] }])).toEqual({ "pf-exp-0-title": "required" });
    expect(validateExperience([{ title: "", company: "", startDate: null, endDate: null, current: false, bullets: [] }])).toEqual({});
    expect(validateExperience([{ title: "R", company: "", startDate: "2024-05", endDate: "2024-01", current: false, bullets: [] }])).toEqual({ "pf-exp-0-end": "endBeforeStart" });
    expect(validateExperience([{ title: "R", company: "", startDate: "2024-05", endDate: "2024-01", current: true, bullets: [] }])).toEqual({});
  });

  it("education: a filled row needs a school", () => {
    expect(validateEducation([{ school: "", degree: "BSc", field: "", startDate: null, endDate: null }])).toEqual({ "pf-edu-0-school": "required" });
  });

  it("certificates: name, date format and http(s) link; Academy rows are skipped", () => {
    expect(validateCertificates([{ name: "", issuer: "X", date: "26/05", url: "ftp://x", academy: false }])).toEqual({ "pf-cert-0-name": "required", "pf-cert-0-date": "date", "pf-cert-0-url": "url" });
    expect(validateCertificates([{ name: "C", issuer: "", date: "2026-05", url: "https://x.pt", academy: false }])).toEqual({});
    expect(validateCertificates([{ name: "", issuer: "", date: "bad", url: "bad", academy: true }])).toEqual({});
  });

  it("links need http(s); empty rows are dropped on save, not errors", () => {
    expect(validateLinks([{ type: "linkedin", url: "linkedin.com/in/x" }])).toEqual({ "pf-link-0-url": "url" });
    expect(validateLinks([{ type: "linkedin", url: "" }])).toEqual({});
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("rate 0–1000 and hours 1–80, whole numbers only", () => {
    expect(validatePreferences({ rate: "20", hours: "40" })).toEqual({});
    expect(validatePreferences({ rate: "", hours: "" })).toEqual({});
    expect(validatePreferences({ rate: "20,5", hours: "0" })).toEqual({ "pf-rate": "rate", "pf-hours": "hours" });
    expect(validatePreferences({ rate: "1001", hours: "81" })).toEqual({ "pf-rate": "rate", "pf-hours": "hours" });
    expect(parseWhole(" 7 ")).toBe(7);
    expect(parseWhole("-1")).toBeNaN();
  });

  it("work authorisation needs a status", () => {
    expect(validateWorkAuth([{ country: "PT", status: " " }])).toEqual({ "pf-wa-0-status": "status" });
  });

  it("helpers: month, comma lists, role cap", () => {
    expect(monthOrNull("2026-13")).toBeNull();
    expect(monthOrNull("2026-01")).toBe("2026-01");
    expect(splitList(" Mercor, mercor ,, Outlier ")).toEqual(["Mercor", "Outlier"]);
    expect(toggleRole(["a", "b", "c", "d", "e"], "f")).toEqual(["a", "b", "c", "d", "e"]);
    expect(toggleRole(["a", "b"], "a")).toEqual(["b"]);
  });
});
