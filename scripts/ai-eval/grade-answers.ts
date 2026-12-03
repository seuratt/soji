/**
 * APP-560 · grades answers produced in the Lead's chat (never by an API call: owner rule 02/12). Reads every
 * scripts/ai-eval/answers/<case id>.json, finds its case, and runs the SERVER validator (0 invented facts) and the rule
 * checks (clichés, length, letter shape, gaps). Writes a summary to scripts/ai-eval/results/ and prints it.
 *   npx tsx scripts/ai-eval/grade-answers.ts [answers dir]
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CvDoc } from "../../src/lib/cv/render";
import { allCases, loadSnapshot, type AnyCase } from "./cases";
import { grade, gradeCv, type Grade } from "./grade";

const here = path.dirname(fileURLToPath(import.meta.url));

export type GradedRow = { id: string; area: string; mode: string; grade: Grade | null; error?: string };
const modeOf = (c: AnyCase) => (c.queue === "JOB_PREP" ? c.mode : c.kind);

/** Pure: grade a set of answers (case id → parsed JSON) against the cases. Unknown ids and unreadable answers are reported. */
export function gradeAnswers(cases: AnyCase[], answers: Record<string, unknown>) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const rows: GradedRow[] = [];
  for (const [id, raw] of Object.entries(answers)) {
    const c = byId.get(id);
    if (!c) {
      rows.push({ id, area: "?", mode: "full", grade: null, error: "unknown case id" });
      continue;
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      rows.push({ id, area: c.area, mode: modeOf(c), grade: null, error: "not a JSON object" });
      continue;
    }
    const a = raw as Record<string, unknown>;
    const g = c.queue === "JOB_PREP" ? grade(c.mode, a, c.source as unknown as CvDoc, c.item.job.text, c.expectInjection) : gradeCv(c, a);
    rows.push({ id, area: c.area, mode: modeOf(c), grade: g });
  }
  const graded = rows.filter((r) => r.grade);
  return {
    summary: {
      answers: rows.length,
      accepted: graded.filter((r) => r.grade!.accepted).length,
      /** Answers the server would reject: an invented fact, a broken shape, a link or a placeholder. The bar is 0. */
      rejected: graded.filter((r) => !r.grade!.accepted).length,
      cliches: graded.filter((r) => r.grade!.rules.cliches.length).length,
      lengthOff: graded.filter((r) => !r.grade!.rules.lengthOk).length,
      gapsMalformed: graded.filter((r) => !r.grade!.rules.gapsOk).length,
      unreadable: rows.filter((r) => r.error).length,
    },
    rows,
  };
}

if (process.argv[1]?.endsWith("grade-answers.ts")) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(here, "answers");
  if (!existsSync(dir)) {
    console.error(`No answers folder: ${dir}`);
    process.exit(2);
  }
  const answers: Record<string, unknown> = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    try {
      answers[f.replace(/\.json$/, "")] = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
    } catch {
      answers[f.replace(/\.json$/, "")] = null;
    }
  }
  const res = gradeAnswers(allCases(loadSnapshot()), answers);
  mkdirSync(path.join(here, "results"), { recursive: true });
  const file = path.join(here, "results", `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res.summary));
  console.log(`saved ${path.relative(process.cwd(), file)}`);
}
