import { z } from "zod";
import { cvDocSchema } from "@/lib/app/cv-doc";
import type { CvDoc } from "@/lib/cv/render";

/**
 * Weekly Market Match core (spec §9, APP-201…209). Pure functions: weeks, statuses, the skill → Academy module map,
 * and the validation of what the runner sends back (no invented facts).
 */
export const LISBON = "Europe/Lisbon";
export const MAX_CANDIDATES = 40;
export const TOP = 10;
/** Tailored CV + message per weekly match (decision 2026-11-12: 10, was 3). Trial: 1. */
export const ITEMS = 10;
export const LEASE_MS = 30 * 60_000;
export const MAX_ATTEMPTS = 3;

/** "YYYY-MM-DD" of `now` in Lisbon. */
export function lisbonDay(now: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LISBON, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The Monday a weekly match is delivered on: today if it is Monday in Lisbon, otherwise the next Monday. */
export function deliveryMonday(now: Date): string {
  const d = new Date(`${lisbonDay(now)}T12:00:00Z`);
  const add = (8 - d.getUTCDay()) % 7; // 1 = Monday
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
}

/** Hour (0–23) and weekday (0 = Sunday) in Lisbon. */
export function lisbonClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: LISBON, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")!.value;
  return { hour: Number(parts.find((p) => p.type === "hour")!.value), weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd) };
}

/**
 * Skill gaps → SOJI Academy modules (§9.3). Static, reviewed by hand; a skill without a module shows "no SOJI module".
 * Keys are lower-case fragments matched against the skill name the runner returns.
 */
export const SKILL_MODULES: [RegExp, string][] = [
  [/rubric|grading|scoring|evaluation criteria/i, "rubrics"],
  [/justif|rationale|explain (your )?rating/i, "justifications"],
  [/safety|red[- ]?team|policy|harm/i, "safety-policy"],
  [/fact[- ]?check|source|citation|verification|research/i, "sources-verification"],
  [/compar|side[- ]by[- ]side|preference|ranking|rlhf/i, "comparing-answers"],
  [/image|audio|video|multimodal|long conversation|multi[- ]turn/i, "multimodal-and-long-conversations"],
  [/assessment|qualification|screening|selection test|skills test/i, "selection-test-practice"],
  [/freelanc|invoice|time tracking|contractor/i, "freelance-practice"],
  [/annotation|labell?ing|tagging|data entry/i, "task-types-by-domain"],
  [/prompt|ai training|model evaluation|llm/i, "how-training-works"],
];
export const moduleForSkill = (skill: string) => SKILL_MODULES.find(([re]) => re.test(skill))?.[1] ?? null;

/** What the runner returns for one weekly match (§9.3). Bounded so a bad answer cannot flood the database. */
export const runnerResultSchema = z.object({
  ranking: z
    .array(z.object({ ref: z.string().max(191), score: z.number().int().min(0).max(100), why: z.string().max(240) }))
    .min(1)
    .max(TOP),
  items: z
    .array(z.object({ ref: z.string().max(191), cv: cvDocSchema, message: z.string().max(1200), messageLocale: z.string().max(8) }))
    .max(ITEMS),
  gaps: z.array(z.object({ skill: z.string().max(80), seenIn: z.number().int().min(1).max(TOP) })).max(10),
});
export type RunnerResult = z.infer<typeof runnerResultSchema>;

export type ValidationIssue = { item?: number; code: "unknown_ref" | "duplicate_ref" | "new_employer" | "new_title" | "changed_dates" | "too_long" | "item_not_ranked" };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * Checks a runner answer against the candidates and the person's own base CV (R2): every ranked job must be a candidate,
 * no duplicates, and each tailored CV may only reword — employers, titles and dates must be exactly the profile's.
 * Returns the issues; an item with issues is dropped, a ranking issue rejects the whole answer.
 */
export function validateRunnerResult(r: RunnerResult, candidates: Set<string>, base: CvDoc): { ok: boolean; issues: ValidationIssue[]; badItems: Set<number> } {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  for (const x of r.ranking) {
    if (!candidates.has(x.ref)) issues.push({ code: "unknown_ref" });
    if (seen.has(x.ref)) issues.push({ code: "duplicate_ref" });
    seen.add(x.ref);
  }
  const rankingOk = issues.length === 0;
  const roles = base.experience.map((e) => ({ company: norm(e.company), title: norm(e.title), start: norm(e.start), end: norm(e.end) }));
  const badItems = new Set<number>();
  r.items.forEach((it, i) => {
    const add = (code: ValidationIssue["code"]) => {
      issues.push({ item: i, code });
      badItems.add(i);
    };
    if (!seen.has(it.ref)) add("item_not_ranked");
    if (words(it.message) > 120) add("too_long");
    for (const e of it.cv.experience) {
      const match = roles.find((r0) => r0.company === norm(e.company) && r0.title === norm(e.title));
      if (!roles.some((r0) => r0.company === norm(e.company))) add("new_employer");
      else if (!match) add("new_title");
      else if (match.start !== norm(e.start) || match.end !== norm(e.end)) add("changed_dates");
    }
  });
  return { ok: rankingOk, issues, badItems };
}
