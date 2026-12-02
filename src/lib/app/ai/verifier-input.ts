import { cvDocSchema } from "@/lib/app/cv-doc";
import { answersText, type CreateAnswers } from "@/lib/app/cv-ai/core";
import { docToText, type CvDoc } from "@/lib/cv/render";
import type { VerifierInput } from "./verifier";

/** The worker's item carries the CV without links; the text render needs the field. */
const withLinks = (d: CvDoc): CvDoc => ({ ...d, links: d.links ?? [] });

/**
 * APP-556 round 9 · the verifier's input, built from what the model SAW (already redacted) and what it wrote. Pure, so the
 * server (precheck routes) and the eval export (the Lead runs the verifier prompt in chat) build exactly the same text.
 */
export function jobPrepVerifierInput(seen: CvDoc, jobText: string, raw: unknown, messageOnly: boolean, note?: string | null): VerifierInput {
  const out = (raw ?? {}) as { headline?: string; summary?: string; skills?: string[]; bullets?: string[][]; message?: string; changes?: { after?: string; why?: string }[] };
  const output = messageOnly
    ? `MESSAGE:\n${out.message ?? ""}`
    : [`HEADLINE: ${out.headline ?? ""}`, `SUMMARY: ${out.summary ?? ""}`, `SKILLS: ${(out.skills ?? []).join(", ")}`, ...(out.bullets ?? []).map((b, i) => `ROLE ${i + 1} BULLETS:\n- ${b.join("\n- ")}`), `MESSAGE:\n${out.message ?? ""}`, ...(out.changes ?? []).map((c) => `CHANGE REASON: ${c.why ?? ""}`)].join("\n");
  const facts = note?.trim() ? `\n\nFACTS THE PERSON CONFIRMED:\n${note.trim()}` : "";
  return { kind: messageOnly ? "message" : "job_prep", source: `CV:\n${docToText(withLinks(seen), {})}${facts}\n\nJOB AD:\n${jobText}`, output };
}

/** CV requests: the source is the CV the model saw (REVIEW/LANGUAGE) or the guided answers (CREATE). */
export function cvVerifierInput(kind: string, seen: CvDoc | null, answers: CreateAnswers | null, raw: unknown): VerifierInput {
  const source = kind === "CREATE" && answers ? `GUIDED ANSWERS:\n${answersText(answers)}` : `CV:\n${seen ? docToText(withLinks(seen), {}) : ""}`;
  const cv = (raw as { cv?: unknown } | null)?.cv;
  const parsed = cvDocSchema.safeParse(cv);
  const output = parsed.success ? docToText(parsed.data as CvDoc, {}) : JSON.stringify(cv ?? {}).slice(0, 20_000);
  return { kind: kind.toLowerCase(), source, output };
}
