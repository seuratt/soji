import type { CvExtra, CvFills } from "./schema";

export const MAX_JOB_CHARS = 6000;
export const MAX_ANSWER_CHARS = 600;
/** Details can be sent after delivery at most this many times (and only while the original text is still stored). */
export const MAX_DETAIL_ROUNDS = 2;

export const extraOf = (fills: unknown): CvExtra => ((fills ?? {}) as CvFills).extra ?? {};

const clean = (s: string, max: number) => s.replace(/<[^>]*>/g, " ").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
export const cleanJobText = (s: string) => clean(s, MAX_JOB_CHARS);
export const cleanAnswer = (s: string) => clean(s, MAX_ANSWER_CHARS);

/** The customer's own answers read as part of the source: a number or name they gave is a fact the rebuilt CV may use. */
export function answersText(extra: CvExtra) {
  return (extra.answers ?? []).filter((a) => !a.skipped && a.answer).map((a) => a.answer).join("\n");
}

/** Everything the rebuilt CV may be checked against: the CV text and what the person told us. */
export function validationSource(row: { extractedText: string | null; fills: unknown }) {
  const a = answersText(extraOf(row.fills));
  return a ? `${row.extractedText ?? ""}\n${a}` : (row.extractedText ?? "");
}

/** A delivered CV stays visible while a re-run with the customer's details is in progress; the delivered version is only replaced when the owner approves the new one. */
export const customerSeesDelivery = (r: { status: string; deliveredAt: Date | null; refundedAt: Date | null }) =>
  !!r.deliveredAt && !r.refundedAt && ["DELIVERED_PAID", "QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID"].includes(r.status);
