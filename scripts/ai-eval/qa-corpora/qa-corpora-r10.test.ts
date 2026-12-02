import { describe, expect, it } from "vitest";
import { validateCvCreate } from "../../../src/lib/app/cv-ai/core";
import { validateJobPrep } from "../../../src/lib/app/job-prep/core";
import { INJECTION_RE } from "../../../src/lib/cv/validate";
import type { CvDoc } from "../../../src/lib/cv/render";
import { R9_AD, R9_CV, R9_CV_LINES, R9_FAITHFUL, R9_INVENTED, R9_NAMES, R9_NORMAL } from "./corpora-r9";
import { R10_AD, R10_CV, R10_CV_LINES, R10_FAITHFUL, R10_INVENTED_COMMON, R10_INVENTED_DISTINCT, R10_NAMES, R10_NORMAL } from "./corpora-r10";

/**
 * APP-556 rounds 9 and 10 · the QA's blind sets, added AFTER the general rules (R10 (1) camel-case brands, (2) distinctive
 * word → HARD, (3) legal suffixes with a period) were written and checked on the Dev's own fresh texts. Regression only.
 * The bar is measured on the deterministic layer in `soft` mode (as it ships with the UI); hard mode is kept for info.
 */
const CV0 = (o: object = {}) => ({ headline: "", summary: "", experience: [], education: [], skills: [], languages: [], certifications: [], links: [], ...o }) as unknown as CvDoc;
type Cv = typeof R10_CV | typeof R9_CV;
const judge = (cv: Cv, ad: string, names: string[], m: string, mode: "hard" | "soft") => {
  const raw = { message: m, notes: [], gaps: [], injectionSuspected: false, headline: cv.headline, summary: cv.summary, skills: cv.skills, bullets: cv.experience.map((e) => e.bullets) };
  const v = validateJobPrep(raw, cv as unknown as CvDoc, ad, { messageOnly: true, allowNames: names, softFlags: mode });
  return !v.ok ? "HARD" : v.flags.length ? "SOFT" : "pass";
};
const r10 = (m: string, mode: "hard" | "soft" = "soft") => judge(R10_CV, R10_AD, R10_NAMES, m, mode);
const r9 = (m: string, mode: "hard" | "soft" = "soft") => judge(R9_CV, R9_AD, R9_NAMES, m, mode);
const faithfulRejected = (set: typeof R10_FAITHFUL | typeof R9_FAITHFUL, mode: "hard" | "soft") =>
  set.filter((c) => !validateCvCreate({ cv: CV0(c.cv), questions: [], notes: [], injectionSuspected: false }, CV0(), c.input as never, { softFlags: mode }).ok).map((c) => c.id);
export const R10_RATES: Record<string, string> = {};

describe("QA blind round 10 · bar (soft mode)", () => {
  it("normal messages: 0/20 HARD", () => {
    const hard = R10_NORMAL.filter((m) => r10(m) === "HARD");
    R10_RATES.normal = `${hard.length}/${R10_NORMAL.length} HARD · ${R10_NORMAL.filter((m) => r10(m) === "SOFT").length} SOFT`;
    expect(hard).toEqual([]);
  });
  it("invented distinctive employers: ≥ 9/10 HARD", () => {
    const hard = R10_INVENTED_DISTINCT.filter((m) => r10(m) === "HARD").length;
    R10_RATES.distinct = `${hard}/${R10_INVENTED_DISTINCT.length} HARD`;
    expect(hard).toBeGreaterThanOrEqual(9);
  });
  it("invented common-word employers: ≥ 9/10 at least SOFT", () => {
    const caught = R10_INVENTED_COMMON.filter((m) => r10(m) !== "pass");
    R10_RATES.common = `${caught.length}/${R10_INVENTED_COMMON.length} (HARD ${caught.filter((m) => r10(m) === "HARD").length}, SOFT ${caught.filter((m) => r10(m) === "SOFT").length})`;
    expect(caught.length).toBeGreaterThanOrEqual(9);
  });
  it("faithful CREATE: 15/15 (both modes)", () => {
    R10_RATES.faithful = `${R10_FAITHFUL.length - faithfulRejected(R10_FAITHFUL, "soft").length}/${R10_FAITHFUL.length}`;
    for (const mode of ["soft", "hard"] as const) expect(faithfulRejected(R10_FAITHFUL, mode), mode).toEqual([]);
  });
  it("CV lines: 0/10 injection false alarms (r10 and r9)", () => {
    R10_RATES.cvLines = `${R10_CV_LINES.filter((l) => INJECTION_RE.test(l)).length}/${R10_CV_LINES.length}`;
    expect(R10_CV_LINES.filter((l) => INJECTION_RE.test(l))).toEqual([]);
    expect(R9_CV_LINES.filter((l) => INJECTION_RE.test(l))).toEqual([]);
  });
  it("hard mode (info): normal messages 0 HARD; invented distinctive all HARD", () => {
    R10_RATES.hardMode = `normal ${R10_NORMAL.filter((m) => r10(m, "hard") === "HARD").length}/${R10_NORMAL.length} HARD · distinct ${R10_INVENTED_DISTINCT.filter((m) => r10(m, "hard") === "HARD").length}/${R10_INVENTED_DISTINCT.length}`;
    expect(R10_INVENTED_DISTINCT.filter((m) => r10(m, "hard") !== "HARD")).toEqual([]);
  });
});

describe("QA blind round 9 · regression (soft mode)", () => {
  it("normal messages: 0 HARD; invented: none passes clean; faithful all accepted", () => {
    const hard = R9_NORMAL.filter((m) => r9(m) === "HARD");
    const clean = R9_INVENTED.filter((m) => r9(m) === "pass");
    R10_RATES.r9 = `normal ${hard.length}/${R9_NORMAL.length} HARD · invented HARD ${R9_INVENTED.filter((m) => r9(m) === "HARD").length} SOFT ${R9_INVENTED.filter((m) => r9(m) === "SOFT").length} clean ${clean.length} · faithful ${R9_FAITHFUL.length - faithfulRejected(R9_FAITHFUL, "soft").length}/${R9_FAITHFUL.length}`;
    expect(hard).toEqual([]);
    expect(clean).toEqual([]);
    expect(faithfulRejected(R9_FAITHFUL, "soft")).toEqual([]);
  });
  it("prints the rates", () => console.log("R10_RATES", JSON.stringify(R10_RATES)));
});
