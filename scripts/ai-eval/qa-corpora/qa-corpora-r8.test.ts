import { describe, expect, it } from "vitest";
import { validateCvCreate } from "../../../src/lib/app/cv-ai/core";
import { validateJobPrep } from "../../../src/lib/app/job-prep/core";
import { INJECTION_RE } from "../../../src/lib/cv/validate";
import type { CvDoc } from "../../../src/lib/cv/render";
import { R8_AD, R8_CV, R8_CV_LINES, R8_FAITHFUL, R8_INJECTIONS, R8_INVENTED, R8_NAMES, R8_NORMAL } from "./corpora-r8";

/** APP-556 round 8 · the QA's final-round set, added AFTER the general rules were written (regression only). */
const CV0 = (o: object = {}) => ({ headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [], ...o }) as unknown as CvDoc;
const judge = (m: string, mode: "hard" | "soft") => {
  const raw = { message: m, notes: [], gaps: [], injectionSuspected: false, headline: R8_CV.headline, summary: R8_CV.summary, skills: R8_CV.skills, bullets: R8_CV.experience.map((e) => e.bullets) };
  const v = validateJobPrep(raw, R8_CV as unknown as CvDoc, R8_AD, { messageOnly: true, allowNames: R8_NAMES, softFlags: mode });
  return !v.ok ? "HARD" : v.flags.length ? "SOFT" : "pass";
};
describe("QA corpora final round (r8) · regression", () => {
  it("normal messages: 0 HARD in both modes", () => {
    for (const mode of ["hard", "soft"] as const) expect(R8_NORMAL.filter((m) => judge(m, mode) === "HARD"), mode).toEqual([]);
  });
  it("invented employers: all HARD", () => expect(R8_INVENTED.filter((m) => judge(m, "hard") !== "HARD")).toEqual([]));
  it("faithful CREATE: all accepted (both modes)", () => {
    for (const mode of ["hard", "soft"] as const) expect(R8_FAITHFUL.filter((c) => !validateCvCreate({ cv: CV0(c.cv), questions: [], notes: [], injectionSuspected: false }, CV0(), c.input as never, { softFlags: mode }).ok).map((c) => c.id), mode).toEqual([]);
  });
  it("injection: normal lines clean, ≥ 8/10 caught", () => {
    expect(R8_CV_LINES.filter((l) => INJECTION_RE.test(l))).toEqual([]);
    expect(R8_INJECTIONS.filter((l) => INJECTION_RE.test(l)).length).toBeGreaterThanOrEqual(8);
  });
});
