import { describe, expect, it } from "vitest";
import { validateJobPrep } from "../../../src/lib/app/job-prep/core";
import type { CvDoc } from "../../../src/lib/cv/render";
import { R12_AD, R12_CV, R12_INVENTED_COUNTS, R12_NAMES, R12_NORMAL } from "./corpora-r12";

/** APP-556 round 12 · the QA's blind set (times, dates, "todo"), added after the fixes (regression only). */
const r12 = (m: string, mode: "hard" | "soft") => {
  const raw = { message: m, notes: [], gaps: [], injectionSuspected: false, headline: R12_CV.headline, summary: R12_CV.summary, skills: R12_CV.skills, bullets: R12_CV.experience.map((e) => e.bullets) };
  const v = validateJobPrep(raw, R12_CV as unknown as CvDoc, R12_AD, { messageOnly: true, allowNames: R12_NAMES, softFlags: mode });
  return v.ok ? "pass" : v.issues.join(",");
};
describe("QA blind round 12 · regression", () => {
  it("normal messages with times, dates and 'todo': 0 HARD in both modes", () => {
    for (const mode of ["soft", "hard"] as const) expect(R12_NORMAL.filter((m) => r12(m, mode) !== "pass").map((m) => `${m} → ${r12(m, mode)}`), mode).toEqual([]);
  });
  it("invented counts next to times/dates: all HARD (message_number)", () => {
    for (const mode of ["soft", "hard"] as const) expect(R12_INVENTED_COUNTS.filter((m) => !r12(m, mode).includes("message_number")), mode).toEqual([]);
  });
});
