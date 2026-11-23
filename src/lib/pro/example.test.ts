import { describe, expect, it } from "vitest";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { runnerResultSchema, validateRunnerResult } from "@/lib/app/weekly/core";
import { PRO_EXAMPLE as X } from "./example";

describe("/pro example passes the Market Match checks", () => {
  const result = {
    ranking: [{ ref: X.job.ref, score: 88, why: "Spreadsheet checks and workbook upkeep are the core of the role." }],
    items: [{ ref: X.job.ref, cv: X.tailored, message: X.message, messageLocale: "en" }],
    gaps: [],
  };

  it("has the runner's shape", () => {
    expect(cvDocSchema.safeParse(X.base).success).toBe(true);
    expect(runnerResultSchema.safeParse(result).success).toBe(true);
  });

  it("keeps employers, titles and dates and a short message", () => {
    const v = validateRunnerResult(result, new Set([X.job.ref]), X.base);
    expect(v.issues).toEqual([]);
  });

  it("only reorders: no new bullet, skill, school or language", () => {
    const sorted = (a: string[]) => [...a].sort();
    X.tailored.experience.forEach((e, i) => expect(sorted(e.bullets)).toEqual(sorted(X.base.experience[i]!.bullets)));
    expect(sorted(X.tailored.skills)).toEqual(sorted(X.base.skills));
    expect(X.tailored.education).toEqual(X.base.education);
    expect(X.tailored.languages).toEqual(X.base.languages);
  });
});
