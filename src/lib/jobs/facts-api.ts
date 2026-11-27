/**
 * APP-547 · Optional structured facts in the SOJI publish API (POST /api/publish/jobs, PATCH /api/publish/jobs/[id]).
 * Every field is optional and backwards compatible: a request without `facts` gets the catalogue defaults (HOURLY, REMOTE)
 * plus whatever the posting text states. `null` clears the publisher's overrides.
 */
import { z } from "zod";
import { EMPLOYMENT_TYPES, SALARY_PERIODS, WORKPLACES, factsForSojiJob, mergeOverrides, readFacts, type FactOverrides, type JobFacts } from "./facts";

export const jobFactsInputSchema = z
  .object({
    employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).min(1).max(EMPLOYMENT_TYPES.length).optional(),
    workplace: z.array(z.enum(WORKPLACES)).min(1).max(WORKPLACES.length).optional(),
    visaSponsorship: z.enum(["YES", "NO", "UNKNOWN"]).optional(),
    salaryPeriod: z.enum(SALARY_PERIODS).optional(),
    remoteRegions: z.array(z.string().regex(/^([A-Z]{2}|worldwide)$/)).min(1).max(80).optional(),
    timezoneOverlap: z.object({ hours: z.number().int().min(1).max(12).nullable(), zones: z.array(z.string().trim().min(1).max(12)).max(6) }).optional(),
  })
  .strict()
  .nullable()
  .optional();

export type JobFactsInput = z.infer<typeof jobFactsInputSchema>;

type SojiRow = {
  location: string;
  remote: boolean;
  contractType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "FREELANCE";
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  facts?: unknown;
};

/**
 * Facts to store for a SOJI job after a create or update. `input` undefined keeps the stored publisher overrides,
 * `null` clears them, an object merges over them.
 */
export function sojiFactsAfterWrite(row: SojiRow, description: string, input: JobFactsInput): JobFacts {
  const stored = readFacts(row.facts).api;
  const overrides: FactOverrides | undefined = input === null ? undefined : input === undefined ? stored : mergeOverrides(stored, input as FactOverrides);
  return factsForSojiJob({ ...row, description, overrides: overrides ?? null });
}
