import { describe, expect, it } from "vitest";
import { countryOfText, cvFirstAnswersSchema, cvFirstOn, draftFresh, DRAFT_TTL_MS, quizProfile, ruleSummary, siteLocaleOf, suggestedRoles } from "./core";
import { CV_FIRST_COPY } from "@/lib/app/copy-cv-first";

const words = { about: "cerca de", years: "anos", year: "ano", lessYear: "menos de um ano" };
const now = new Date("2026-12-16T10:00:00Z");

describe("cv-first core", () => {
  it("switch: on and preview open the wizard, off does not (dev override only in development)", () => {
    expect(cvFirstOn({ cvFirst: "on" }, { env: "production" })).toBe(true);
    expect(cvFirstOn({ cvFirst: "preview" }, { env: "production" })).toBe(true);
    expect(cvFirstOn({ cvFirst: "off" }, { env: "production", query: "on" })).toBe(false);
    expect(cvFirstOn({ cvFirst: "off" }, { env: "development", query: "on" })).toBe(true);
  });

  it("draft lives 30 days", () => {
    expect(draftFresh({ savedAt: now.getTime() - 1000 }, now.getTime())).toBe(true);
    expect(draftFresh({ savedAt: now.getTime() - DRAFT_TTL_MS - 1 }, now.getTime())).toBe(false);
    expect(draftFresh(null)).toBe(false);
  });

  it("quiz → profile with years as a current role, max 5 skills", () => {
    const p = quizProfile({ role: "  Enfermeira ", years: "y3_5", skills: ["Excel", "Excel", "a", "b", "c", "d", "e"] }, now);
    expect(p.profession).toBe("Enfermeira");
    expect(p.experiences[0]).toMatchObject({ title: "Enfermeira", current: true, startDate: "2023-01" });
    expect(p.skills).toHaveLength(5);
    expect(ruleSummary(p, now, words)).toBe("Enfermeira · cerca de 4 anos");
  });

  it("a skills-group line is never the role", () => {
    const p = { ...quizProfile({ role: "x", years: null, skills: [] }, now), profession: "", targetTitles: [], headline: "Front-end developer", experiences: [{ title: "Front-end: HTML5", company: "", startDate: null, endDate: null, current: true, bullets: [] }] };
    expect(ruleSummary(p as never, now, words)).toBe("Front-end developer");
  });

  it("no years → role only", () => {
    expect(ruleSummary(quizProfile({ role: "Barista", years: null, skills: [] }, now), now, words)).toBe("Barista");
  });

  it("country from a CV location line, accents and other languages", () => {
    expect(countryOfText("Lisboa, Portugal")).toBe("PT");
    expect(countryOfText("Madrid, España")).toBe("ES");
    expect(countryOfText("London, UK")).toBe("GB");
    expect(countryOfText("Somewhere")).toBeNull();
  });

  it("answers schema keeps only known countries, max 6", () => {
    const r = cvFirstAnswersSchema.safeParse({ countries: ["pt", "XX"] });
    expect(r.success).toBe(false);
    expect(cvFirstAnswersSchema.parse({ countries: ["pt"] }).countries).toEqual(["PT"]);
  });

  it("suggested areas from the profession", () => {
    expect(suggestedRoles({ profession: "Customer support agent", targetTitles: [], headline: "", experiences: [], skills: [] })).toContain("support");
  });

  it("site language: referer prefix, same-host english, cookie, fallback", () => {
    expect(siteLocaleOf("https://hiring.sojistudio.com/fr/jobs/x", null, "en", "hiring.sojistudio.com")).toBe("fr");
    expect(siteLocaleOf("https://hiring.sojistudio.com/jobs/x", "pt", "pt", "hiring.sojistudio.com")).toBe("en");
    expect(siteLocaleOf("https://www.google.com/search", "de", "en", "hiring.sojistudio.com")).toBe("de");
    expect(siteLocaleOf(null, null, "es")).toBe("es");
  });

  it("copy: 7 languages with the same keys and every area", () => {
    const keys = (o: unknown, pre = ""): string[] =>
      o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, `${pre}${k}.`)) : [pre];
    const en = keys(CV_FIRST_COPY.en).sort();
    for (const l of ["pt", "es", "fr", "de", "it", "hi"]) expect(keys(CV_FIRST_COPY[l]).sort()).toEqual(en);
  });
});
