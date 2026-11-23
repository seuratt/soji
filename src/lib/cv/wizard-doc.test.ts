import { describe, expect, it } from "vitest";
import { cleanPicks, matchRole, mergeWithReview, wizardParts } from "./wizard-doc";
import { parseCvStructure } from "./structure";
import * as T from "./__fixtures__/texts";
import type { CvDoc } from "./render";

const mine = parseCvStructure(T.CLEAN_EN);
const reviewed: CvDoc = {
  headline: "Clinical reviewer for AI",
  summary: "Reviewed summary.",
  experience: [
    { company: "Example Health AI", title: "Clinical Reviewer", start: "2022", end: "Present", bullets: ["Reviewed 300 clinical notes per week."] },
    { company: "Another Place", title: "Writer", start: "2010", end: "2012", bullets: ["x"] },
  ],
  education: [], skills: ["Annotation", "Rubrics"], languages: [], certifications: [], links: [],
};

describe("customer's CV and the review", () => {
  it("matches the same job by company, never a different one", () => {
    expect(matchRole(mine.experience[0], reviewed.experience)).toBe(0);
    expect(matchRole(mine.experience[1], reviewed.experience)).toBe(-1);
  });

  it("takes over only what was accepted and keeps names, dates and companies", () => {
    const m = mergeWithReview(mine, reviewed, { summary: true, roles: { "0": true, "1": true } });
    expect(m.summary).toBe("Reviewed summary.");
    expect(m.headline).toBe(mine.headline);
    expect(m.skills).toEqual(mine.skills);
    expect(m.experience[0].bullets).toEqual(["Reviewed 300 clinical notes per week."]);
    expect(m.experience[0].company).toBe("Example Health AI");
    expect(m.experience[1].bullets).toEqual(mine.experience[1].bullets);
    expect(mergeWithReview(mine, reviewed, {})).toEqual(mine);
  });

  it("cleans the picks and needs a confirmed wizard CV", () => {
    expect(cleanPicks({ summary: "yes", roles: { "0": true, bad: true, "1": "no" } })).toEqual({ headline: false, summary: false, skills: false, roles: { "0": true } });
    expect(wizardParts({ wizard: null, reportLocale: "en" })).toBeNull();
    expect(wizardParts({ wizard: { structure: mine, confirmed: false }, reportLocale: "en" })).toBeNull();
    expect(wizardParts({ wizard: { structure: mine, confirmed: true, template: "compact" }, reportLocale: "en" })?.template).toBe("compact");
  });
});
