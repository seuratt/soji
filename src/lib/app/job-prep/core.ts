import { z } from "zod";
import { INJECTION_RE, numbersIn } from "@/lib/cv/validate";
import type { CvDoc } from "@/lib/cv/render";
import { validateCvAiResult, type CvAiIssue } from "@/lib/app/cv-ai/core";

/**
 * "Prepare CV and message with AI" for one role (audit 2026-11-25, step 4). Pure: allowance, the answer contract and the blocking
 * checks. The model only rewrites text (headline, summary, skills, bullets) and writes the message; employers, titles, dates,
 * education and links come from the source version, so they cannot change. Everything then goes through the CV AI checks.
 */
export const JOB_PREPS_PER_WEEK = 10;
export const TRIAL_JOB_PREPS = 2;
export const JOB_PREP_STATUSES = ["QUEUED", "RUNNING", "READY", "FAILED"] as const;
export type JobPrepStatus = (typeof JOB_PREP_STATUSES)[number];
/** Statuses that use one of the allowance. FAILED never counts: a failure on our side costs the person nothing. */
export const JOB_PREP_COUNTED: JobPrepStatus[] = ["QUEUED", "RUNNING", "READY"];
export const MESSAGE_MAX_CHARS = 1500;
export const NOTE_MAX_CHARS = 300;
export const MAX_ATTEMPTS = 3;
/**
 * APP-552 · consent to send the CV text (no contacts) and the ad to the AI provider, once per account (Pedro 30/11). Bump the
 * version whenever the consent text changes: everyone is asked again.
 */
export const JOB_PREP_CONSENT_VERSION = "2026-11-30";
export type ConsentRow = { jobPrepConsentAt: Date | null; jobPrepConsentVersion: string | null } | null | undefined;
export const hasJobPrepConsent = (a: ConsentRow) => !!a?.jobPrepConsentAt && a.jobPrepConsentVersion === JOB_PREP_CONSENT_VERSION;
/** What the server does with a request: stored consent → ok; ticked now → store it, then ok; neither → refuse. */
export function consentDecision(a: ConsentRow, ticked: boolean): "ok" | "store" | "refuse" {
  if (hasJobPrepConsent(a)) return "ok";
  return ticked === true ? "store" : "refuse";
}

/** APP-552 · kinds of preparation: the CV and the message (null in the database), or only the message (the person's own CV). */
export const JOB_PREP_KINDS = ["FULL", "MESSAGE"] as const;
export type JobPrepKind = (typeof JOB_PREP_KINDS)[number];
export const prepKind = (k: string | null | undefined): JobPrepKind => (k === "MESSAGE" ? "MESSAGE" : "FULL");

/** Pedro, 2026-11-25: Pro (paid or offered) 10 a week, the free week 2 in total, free plan none. */
export function jobPrepAllowance(plan: { paid: boolean; trial: boolean }, used: { week: number; trial: number }, extra = 0) {
  if (!plan.paid) return { limit: 0, left: 0, extra: 0 };
  if (plan.trial) return { limit: TRIAL_JOB_PREPS, left: Math.max(0, TRIAL_JOB_PREPS - used.trial), extra: 0 };
  // APP-554 G7: extra preparations earned with the full-week reward (ProCredit JOB_PREP), only on a paid plan (not the
  // trial) and only while the reward switch is on (the caller passes 0 otherwise). Used after the weekly quota.
  const bonus = Math.max(0, Math.floor(extra));
  return { limit: JOB_PREPS_PER_WEEK, left: Math.max(0, JOB_PREPS_PER_WEEK - used.week) + bonus, extra: bonus };
}

/** Whether the next preparation spends an extra credit (the weekly quota is used up and a credit is left). */
export const spendsExtra = (plan: { paid: boolean; trial: boolean }, used: { week: number; trial: number }, extra: number) =>
  plan.paid && !plan.trial && extra > 0 && JOB_PREPS_PER_WEEK - used.week <= 0;

/** What the model returns (structured output). Bounded so a bad answer cannot flood the database. */
export const jobPrepOutputSchema = z.object({
  headline: z.string().max(160),
  summary: z.string().max(900),
  skills: z.array(z.string().max(60)).max(30),
  /** One list per role, same order as the source experience. */
  bullets: z.array(z.array(z.string().max(300)).max(8)).max(12),
  message: z.string().max(MESSAGE_MAX_CHARS),
  notes: z.array(z.string().max(240)).max(6),
  injectionSuspected: z.boolean(),
});
export type JobPrepOutput = z.infer<typeof jobPrepOutputSchema>;
/** Same shape without length bounds, for the API's structured output; the bounds are checked afterwards by validateJobPrep. */
export const jobPrepApiSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  skills: z.array(z.string()),
  bullets: z.array(z.array(z.string())),
  message: z.string(),
  notes: z.array(z.string()),
  injectionSuspected: z.boolean(),
});

/** The source version with only the rewritten text replaced. */
export function mergeJobPrep(source: CvDoc, out: JobPrepOutput): CvDoc {
  return {
    ...source,
    headline: out.headline,
    summary: out.summary,
    skills: out.skills,
    experience: source.experience.map((e, i) => ({ ...e, bullets: out.bullets[i] ?? e.bullets })),
  };
}

export type JobPrepIssue = CvAiIssue | "bullets_shape" | "message_empty" | "message_link" | "message_number";
export type JobPrepValidation =
  | { ok: true; cv: CvDoc; message: string; notes: string[] }
  | { ok: false; issues: JobPrepIssue[]; injection: boolean };

const URL_RE = /https?:\/\/\S+|www\.\S+/i;
const PLACEHOLDER_RE = /\[[^\]]*\]|\bTBD\b|\bTODO\b|\bXX+\b|\{\{|lorem ipsum/i;

/**
 * Blocking checks. CV: the CV AI review rules (no new employer, title, date, number, link, skill or placeholder). Message: not
 * empty, no link or placeholder, and every number must already be in the CV or in the job ad.
 */
export function validateJobPrep(raw: unknown, source: CvDoc, jobText: string, opts: { messageOnly?: boolean } = {}): JobPrepValidation {
  const parsed = jobPrepOutputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: ["schema"], injection: false };
  const out = parsed.data;
  const issues = new Set<JobPrepIssue>();
  // APP-552 · message only: the person keeps their CV exactly as it is, so whatever came back for the CV is ignored (only
  // a sign of instructions in it still blocks the answer); the message gets every check.
  if (opts.messageOnly) {
    if (out.injectionSuspected) return { ok: false, issues: ["injection"], injection: true };
    const message = out.message.trim();
    if (INJECTION_RE.test(message)) return { ok: false, issues: ["injection"], injection: true };
    if (!message) issues.add("message_empty");
    if (URL_RE.test(message)) issues.add("message_link");
    if (PLACEHOLDER_RE.test(message)) issues.add("placeholder");
    const known = new Set([...numbersIn(JSON.stringify(source)), ...numbersIn(jobText)]);
    if (numbersIn(message).some((n) => !known.has(n))) issues.add("message_number");
    if (issues.size) return { ok: false, issues: [...issues], injection: false };
    return { ok: true, cv: source, message, notes: out.notes };
  }
  if (out.bullets.length !== source.experience.length || out.bullets.some((b, i) => b.length === 0 && (source.experience[i]?.bullets.length ?? 0) > 0)) {
    issues.add("bullets_shape");
  }
  const cv = mergeJobPrep(source, out);
  const review = validateCvAiResult({ cv: { ...cv, links: [] }, changes: [], notes: out.notes, injectionSuspected: out.injectionSuspected }, source, "REVIEW");
  if (!review.ok) {
    if (review.injection) return { ok: false, issues: ["injection"], injection: true };
    review.issues.forEach((x) => issues.add(x));
  }
  const message = out.message.trim();
  if (INJECTION_RE.test(message)) return { ok: false, issues: ["injection"], injection: true };
  if (!message) issues.add("message_empty");
  if (URL_RE.test(message)) issues.add("message_link");
  if (PLACEHOLDER_RE.test(message)) issues.add("placeholder");
  const known = new Set([...numbersIn(JSON.stringify(source)), ...numbersIn(jobText)]);
  if (numbersIn(message).some((n) => !known.has(n))) issues.add("message_number");
  if (issues.size) return { ok: false, issues: [...issues], injection: false };
  return { ok: true, cv: review.ok ? review.cv : cv, message, notes: out.notes };
}
