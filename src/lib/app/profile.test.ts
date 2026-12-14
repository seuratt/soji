import { describe, expect, it } from "vitest";
import { completeness, cvGaps, parseLanguage, structureToDraft, toYearMonth } from "./profile";
import type { CvStructure } from "@/lib/cv/structure";

describe("toYearMonth", () => {
  it.each([
    ["Mar 2021", "2021-03"],
    ["março de 2021", "2021-03"],
    ["03/2021", "2021-03"],
    ["2021-3", "2021-03"],
    ["2019", "2019-01"],
    ["Sept. 2020", "2020-09"],
  ])("%s → %s", (raw, ym) => expect(toYearMonth(raw)).toEqual({ ym, present: false }));
  it("present words", () => {
    for (const p of ["Present", "atual", "Actualidad", "now"]) expect(toYearMonth(p)).toEqual({ ym: null, present: true });
  });
  it("junk", () => {
    expect(toYearMonth("13/2021").ym).toBeNull();
    expect(toYearMonth("someday").ym).toBeNull();
  });
});

describe("parseLanguage", () => {
  it("reads names and levels in EN/PT/ES", () => {
    expect(parseLanguage("Portuguese (native)")).toEqual({ code: "pt", level: "native" });
    expect(parseLanguage("Inglês – C1")).toEqual({ code: "en", level: "C1" });
    expect(parseLanguage("Español fluido")).toEqual({ code: "es", level: "C1" });
    expect(parseLanguage("German basic")).toEqual({ code: "de", level: "A2" });
    expect(parseLanguage("Klingon")).toBeNull();
  });
});

describe("structureToDraft", () => {
  const s: CvStructure = {
    name: "Ana",
    contact: { email: "a@x.test", phone: "", location: "", links: ["https://linkedin.com/in/ana", "https://github.com/ana", "ftp://x"] },
    headline: "AI trainer",
    summary: "Summary",
    experience: [{ title: "Rater", company: "Example", start: "Jan 2024", end: "Present", bullets: ["Rated responses"] }],
    education: [{ degree: "BA Linguistics", institution: "Univ", year: "2020" }],
    skills: ["Python", "python ", "Python", "Annotation"],
    languages: ["Portuguese (native)", "English C1", "Portuguese"],
    confidence: "high",
  };
  it("maps a read CV to a draft without inventing anything", () => {
    const d = structureToDraft(s);
    expect(d.experiences[0]).toEqual({ title: "Rater", company: "Example", startDate: "2024-01", endDate: null, current: true, bullets: ["Rated responses"] });
    expect(d.education[0]).toEqual({ school: "Univ", degree: "BA Linguistics", startDate: null, endDate: "2020-01" });
    expect(d.skills).toEqual(["Python", "Annotation"]);
    expect(d.languages).toEqual([{ code: "pt", level: "native" }, { code: "en", level: "C1" }]);
    expect(d.links).toEqual([{ type: "linkedin", url: "https://linkedin.com/in/ana" }, { type: "github", url: "https://github.com/ana" }]);
  });
});

describe("completeness", () => {
  it("0 for an empty profile, 100 when everything is there", () => {
    expect(completeness({ experiences: 0, skills: 0, education: 0 })).toBe(0);
    expect(
      completeness({ headline: "x", country: "PT", targetRoles: ["developer"], languages: [{}], paymentMethods: ["paypal"], minHourlyUsd: 15, experiences: 1, skills: 3, education: 1, links: [{}] }),
    ).toBe(100);
  });
});

describe("cvGaps (Pedro 2026-12-14)", () => {
  it("lists what a CV from the profile would miss", () => {
    expect(cvGaps({ headline: "", summary: "", experiences: [], skills: 0, education: 0 })).toEqual(["experience", "summary", "skills", "education"]);
    expect(cvGaps({ headline: "Engineer", summary: null, experiences: [3, 0], skills: 5, education: 1 })).toEqual(["bullets"]);
    expect(cvGaps({ headline: null, summary: "x", experiences: [2], skills: 3, education: 1 })).toEqual([]);
  });
});
