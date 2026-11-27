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
  validateAbout,
  validateLanguages,
  validateSkills,
  serverFieldId,
  type ProfileData,
} from "./profile-v2";
import { PROFILE_LIMITS as L } from "./profile-limits";
import { excludedPlatformsSchema, experienceSchema, languagesSchema, linksSchema, timezonesSchema, workAuthSchema } from "./profile-schema";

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

describe("shared limits: client = server (APP-529 QA I1)", () => {
  const exp = (over: Partial<ProfileData["experiences"][number]> = {}) => ({ title: "R", company: "", startDate: null, endDate: null, current: false, bullets: [], ...over });
  it("about: headline and summary lengths", () => {
    expect(validateAbout({ headline: "x".repeat(L.headline + 1), summary: "x".repeat(L.summary + 1) })).toEqual({ "pf-headline": `tooLong:${L.headline}`, "pf-summary": `tooLong:${L.summary}` });
    expect(validateAbout({ headline: "x".repeat(L.headline), summary: "" })).toEqual({});
  });
  it("experience: count, title, company, bullets count and length, start not after this month", () => {
    expect(validateExperience(Array.from({ length: L.experiences + 1 }, () => exp()))["pf-exp-add"]).toBe(`tooMany:${L.experiences}`);
    expect(validateExperience([exp({ title: "x".repeat(L.expTitle + 1), company: "y".repeat(L.expCompany + 1) })])).toMatchObject({ "pf-exp-0-title": `tooLong:${L.expTitle}`, "pf-exp-0-company": `tooLong:${L.expCompany}` });
    expect(validateExperience([exp({ bullets: Array.from({ length: L.bullets + 1 }, () => "b") })])).toEqual({ "pf-exp-0-bullets": `tooMany:${L.bullets}` });
    expect(validateExperience([exp({ bullets: ["b".repeat(L.bulletLength + 1)] })])).toEqual({ "pf-exp-0-bullets": `tooLong:${L.bulletLength}` });
    expect(validateExperience([exp({ startDate: "2030-01" })], "2026-11")).toEqual({ "pf-exp-0-start": "future" });
    expect(validateExperience([exp({ startDate: "2026-11" })], "2026-11")).toEqual({});
    // Same numbers as the server schema.
    expect(experienceSchema.safeParse({ title: "x".repeat(L.expTitle + 1) }).success).toBe(false);
    expect(experienceSchema.safeParse({ title: "R", bullets: Array.from({ length: L.bullets + 1 }, () => "b") }).success).toBe(false);
  });
  it("education and certificates: counts and lengths", () => {
    expect(validateEducation(Array.from({ length: L.education + 1 }, () => ({ school: "S", degree: "", field: "", startDate: null, endDate: null })))["pf-edu-add"]).toBe(`tooMany:${L.education}`);
    expect(validateEducation([{ school: "s".repeat(L.eduText + 1), degree: "", field: "", startDate: null, endDate: null }])).toEqual({ "pf-edu-0-school": `tooLong:${L.eduText}` });
    const cert = { name: "C", issuer: "", date: "", url: "", academy: false };
    expect(validateCertificates(Array.from({ length: L.certificates + 1 }, () => cert))["pf-cert-add"]).toBe(`tooMany:${L.certificates}`);
    expect(validateCertificates([{ ...cert, url: `https://x.pt/${"a".repeat(L.url)}` }])).toEqual({ "pf-cert-0-url": `tooLong:${L.url}` });
  });
  it("skills: count and length", () => {
    expect(validateSkills(Array.from({ length: L.skills + 1 }, (_, i) => `s${i}`).join(","))).toEqual({ "pf-skills": `tooMany:${L.skills}` });
    expect(validateSkills("x".repeat(L.skillLength + 1))).toEqual({ "pf-skills": `tooLong:${L.skillLength}` });
  });
  it("preferences: time zones and platforms to leave out", () => {
    const tz = Array.from({ length: L.timezones + 1 }, (_, i) => `TZ${i}`).join(", ");
    expect(validatePreferences({ rate: "", hours: "", timezones: tz, excluded: "" })).toEqual({ "pf-tz": `tooMany:${L.timezones}` });
    expect(validatePreferences({ rate: "", hours: "", timezones: "x".repeat(L.timezoneLength + 1), excluded: "" })).toEqual({ "pf-tz": `tooLong:${L.timezoneLength}` });
    expect(validatePreferences({ rate: "", hours: "", timezones: "", excluded: Array.from({ length: L.excluded + 1 }, (_, i) => `P${i}`).join(",") })).toEqual({ "pf-excluded": `tooMany:${L.excluded}` });
    expect(timezonesSchema.safeParse(Array.from({ length: L.timezones + 1 }, () => "UTC")).success).toBe(false);
    expect(excludedPlatformsSchema.safeParse(["x".repeat(L.excludedLength + 1)]).success).toBe(false);
  });
  it("eligibility and links: counts and lengths", () => {
    expect(validateLanguages(Array.from({ length: L.languages + 1 }, () => ({ code: "en", level: "B2" })))).toEqual({ "pf-lang-add": `tooMany:${L.languages}` });
    expect(validateWorkAuth([{ country: "PT", status: "s".repeat(L.workAuthStatus + 1) }])).toEqual({ "pf-wa-0-status": `tooLong:${L.workAuthStatus}` });
    expect(validateLinks(Array.from({ length: L.links + 1 }, () => ({ type: "other", url: "https://x.pt" })))["pf-link-add"]).toBe(`tooMany:${L.links}`);
    expect(languagesSchema.safeParse(Array.from({ length: L.languages + 1 }, () => ({ code: "en", level: "B2" }))).success).toBe(false);
    expect(workAuthSchema.safeParse([{ country: "PT", status: "s".repeat(L.workAuthStatus + 1) }]).success).toBe(false);
    expect(linksSchema.safeParse(Array.from({ length: L.links + 1 }, () => ({ type: "other", url: "https://x.pt" }))).success).toBe(false);
  });
});

describe("server paths → editor fields (APP-529 QA I1)", () => {
  it("maps list rows through the rows that were sent", () => {
    expect(serverFieldId("experience", "items.1.title", { items: [0, 2] })).toBe("pf-exp-2-title");
    expect(serverFieldId("experience", "items.0.bullets.3", { items: [1] })).toBe("pf-exp-1-bullets");
    expect(serverFieldId("experience", "items")).toBe("pf-exp-add");
    expect(serverFieldId("skills", "certificates.0.url", { certificates: [2] })).toBe("pf-cert-2-url");
    expect(serverFieldId("skills", "skills.4.name")).toBe("pf-skills");
    expect(serverFieldId("links", "links.0.url", { links: [1] })).toBe("pf-link-1-url");
    expect(serverFieldId("eligibility", "workAuth.0.status", { workAuth: [3] })).toBe("pf-wa-3-status");
  });
  it("maps plain fields and returns null for unknown paths", () => {
    expect(serverFieldId("preferences", "timezones")).toBe("pf-tz");
    expect(serverFieldId("preferences", "timezones.6")).toBe("pf-tz");
    expect(serverFieldId("preferences", "minHourlyUsd")).toBe("pf-rate");
    expect(serverFieldId("eligibility", "country")).toBe("pf-country");
    expect(serverFieldId("about", "headline")).toBe("pf-headline");
    expect(serverFieldId("about", "nope")).toBeNull();
  });
});
