/** APP-560 · fixtures × their real roles × the kinds to test → eval cases (JobPrepItem, as the server would send them). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JOB_PREP_RULES } from "../../src/lib/app/job-prep/core";
import type { JobPrepItem } from "../ai-worker/types";
import { FIXTURES, OWNER_SLOT, type EvalFixture } from "./fixtures";

const here = path.dirname(fileURLToPath(import.meta.url));
export type JobSnap = Record<string, { title: string; company: string; text: string }>;
export const loadSnapshot = (): JobSnap => JSON.parse(readFileSync(path.join(here, "jobs.snapshot.json"), "utf8"));

export type EvalCase = { id: string; area: string; mode: JobPrepItem["mode"]; item: JobPrepItem; source: EvalFixture["cv"] };
const OUTPUT = '{"headline":string,"summary":string,"skills":string[],"bullets":string[][],"message":string,"notes":string[],"gaps":[...],"injectionSuspected":boolean}';

export function buildCases(snap: JobSnap, modes: JobPrepItem["mode"][] = ["full", "message", "letter"]): EvalCase[] {
  const fixtures: EvalFixture[] = [...FIXTURES, ...(OWNER_SLOT.cv ? [{ ...OWNER_SLOT, area: "owner", cv: OWNER_SLOT.cv }] : [])];
  const out: EvalCase[] = [];
  for (const f of fixtures)
    for (const ref of f.jobs) {
      const job = snap[ref];
      if (!job) continue;
      for (const mode of modes)
        out.push({
          id: `${f.id}__${ref}__${mode}`,
          area: f.area,
          mode,
          source: f.cv,
          item: { id: `${f.id}__${ref}__${mode}`, mode, docLanguage: f.docLanguage, messageLanguage: f.messageLanguage, note: null, job, cv: f.cv, instructions: { rules: JOB_PREP_RULES, output: OUTPUT } },
        });
    }
  return out;
}
