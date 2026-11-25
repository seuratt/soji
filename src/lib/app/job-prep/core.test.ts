import { describe, expect, it } from "vitest";
import { jobPrepAllowance, mergeJobPrep, validateJobPrep, JOB_PREPS_PER_WEEK, TRIAL_JOB_PREPS } from "./core";
import type { CvDoc } from "@/lib/cv/render";

const source: CvDoc = {
  name: "", headline: "QA analyst", summary: "Five years testing spreadsheets and reports.", contact: [], links: [],
  experience: [{ title: "QA Analyst", company: "Acme", start: "2020", end: "Present", location: "Lisbon", bullets: ["Tested 40 workbooks a month", "Wrote test plans"] }],
  education: [{ institution: "Uni Lisboa", degree: "BSc Maths", year: "2019" }],
  skills: ["Excel", "SQL", "Test plans"], languages: [{ language: "Portuguese", level: "Native" }], certifications: [],
} as unknown as CvDoc;
const job = "Spreadsheet QA evaluator at Mercor. Review AI-generated workbooks for accuracy. Remote, 20 hours a week.";
const good = {
  headline: "QA analyst for spreadsheets and reports",
  summary: "Five years testing spreadsheets and reports, with a focus on accuracy.",
  skills: ["Excel", "Test plans", "SQL"],
  bullets: [["Tested 40 workbooks a month for accuracy", "Wrote test plans"]],
  message: "Hello, I have five years of experience testing spreadsheets and reports at Acme. I would like to help Mercor review AI-generated workbooks.",
  notes: ["Add any spreadsheet tools you used, if true."],
  injectionSuspected: false,
};

describe("job preparation allowance (Pedro 2026-11-25: Pro 10/week, trial 2, free 0)", () => {
  it("free plan cannot prepare; trial has 2 in total; paid has 10 a week", () => {
    expect(jobPrepAllowance({ paid: false, trial: false }, { week: 0, trial: 0 })).toEqual({ limit: 0, left: 0 });
    expect(jobPrepAllowance({ paid: true, trial: true }, { week: 1, trial: 1 })).toEqual({ limit: TRIAL_JOB_PREPS, left: 1 });
    expect(jobPrepAllowance({ paid: true, trial: true }, { week: 2, trial: 2 }).left).toBe(0);
    expect(jobPrepAllowance({ paid: true, trial: false }, { week: 3, trial: 2 })).toEqual({ limit: JOB_PREPS_PER_WEEK, left: 7 });
    expect(jobPrepAllowance({ paid: true, trial: false }, { week: 12, trial: 0 }).left).toBe(0);
  });
});

describe("job preparation result", () => {
  it("keeps employers, titles and dates from the source and accepts honest rewording", () => {
    const v = validateJobPrep(good, source, job);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.cv.experience[0]).toMatchObject({ title: "QA Analyst", company: "Acme", start: "2020", end: "Present" });
    expect(v.cv.experience[0]!.bullets[0]).toBe("Tested 40 workbooks a month for accuracy");
    expect(v.message).toContain("Mercor");
  });
  it("rejects a number that is neither in the CV nor in the job ad", () => {
    const v = validateJobPrep({ ...good, summary: "8 years testing spreadsheets and reports." }, source, job);
    expect(v.ok).toBe(false);
  });
  it("rejects a skill the CV never mentions and a link in the message", () => {
    expect(validateJobPrep({ ...good, skills: ["Excel", "Python"] }, source, job).ok).toBe(false);
    expect(validateJobPrep({ ...good, message: good.message + " See https://x.example" }, source, job).ok).toBe(false);
  });
  it("rejects a bullet list that does not match the roles", () => {
    expect(validateJobPrep({ ...good, bullets: [] }, source, job).ok).toBe(false);
  });
  it("merges only the rewritten text into the source", () => {
    const cv = mergeJobPrep(source, good);
    expect(cv.education).toEqual(source.education);
    expect(cv.headline).toBe(good.headline);
  });
});
