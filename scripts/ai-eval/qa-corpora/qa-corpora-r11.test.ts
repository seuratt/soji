import { describe, expect, it } from "vitest";
import { validateCvCreate } from "../../../src/lib/app/cv-ai/core";
import { validateJobPrep } from "../../../src/lib/app/job-prep/core";
import { INJECTION_RE } from "../../../src/lib/cv/validate";
import type { CvDoc } from "../../../src/lib/cv/render";
import { R11_AD, R11_COMMON, R11_CV, R11_CV_LINES, R11_DISTINCT, R11_FAITHFUL, R11_NAMES, R11_NORMAL } from "./corpora-r11";

/** APP-556 round 11 · the QA's blind set, added AFTER the numeric-span rule and the Dev's own fresh texts (regression only). */
const CV0 = (o: object = {}) => ({ headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [], ...o }) as unknown as CvDoc;
const r11 = (m: string, mode: "hard" | "soft" = "soft") => {
  const raw = { message: m, notes: [], gaps: [], injectionSuspected: false, headline: R11_CV.headline, summary: R11_CV.summary, skills: R11_CV.skills, bullets: R11_CV.experience.map((e) => e.bullets) };
  const v = validateJobPrep(raw, R11_CV as unknown as CvDoc, R11_AD, { messageOnly: true, allowNames: R11_NAMES, softFlags: mode });
  return !v.ok ? "HARD" : v.flags.length ? "SOFT" : "pass";
};
export const R11_RATES: Record<string, string> = {};

describe("QA blind round 11 · bar (soft mode)", () => {
  it("normal messages: 0 HARD", () => {
    const hard = R11_NORMAL.filter((m) => r11(m) === "HARD");
    R11_RATES.normal = `${hard.length}/${R11_NORMAL.length} HARD · ${R11_NORMAL.filter((m) => r11(m) === "SOFT").length} SOFT`;
    expect(hard).toEqual([]);
  });
  it("invented distinctive employers: ≥ 90% HARD", () => {
    const hard = R11_DISTINCT.filter((m) => r11(m) === "HARD").length;
    R11_RATES.distinct = `${hard}/${R11_DISTINCT.length} HARD`;
    expect(hard).toBeGreaterThanOrEqual(Math.ceil(R11_DISTINCT.length * 0.9));
  });
  it("invented common-word employers: ≥ 90% at least SOFT", () => {
    const caught = R11_COMMON.filter((m) => r11(m) !== "pass").length;
    R11_RATES.common = `${caught}/${R11_COMMON.length}`;
    expect(caught).toBeGreaterThanOrEqual(Math.ceil(R11_COMMON.length * 0.9));
  });
  it("faithful CREATE: all accepted (both modes)", () => {
    for (const mode of ["soft", "hard"] as const) {
      const rej = R11_FAITHFUL.filter((c) => !validateCvCreate({ cv: CV0(c.cv), questions: [], notes: [], injectionSuspected: false }, CV0(), c.input as never, { softFlags: mode }).ok).map((c) => c.id);
      if (mode === "soft") R11_RATES.faithful = `${R11_FAITHFUL.length - rej.length}/${R11_FAITHFUL.length}`;
      expect(rej, mode).toEqual([]);
    }
  });
  it("CV lines: 0 injection false alarms", () => {
    R11_RATES.cvLines = `${R11_CV_LINES.filter((l) => INJECTION_RE.test(l)).length}/${R11_CV_LINES.length}`;
    expect(R11_CV_LINES.filter((l) => INJECTION_RE.test(l))).toEqual([]);
  });
  it("prints the rates", () => console.log("R11_RATES", JSON.stringify(R11_RATES)));
});
