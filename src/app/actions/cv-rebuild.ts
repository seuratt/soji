"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { REBUILD } from "@/lib/cv/constants";
import { cleanContact, cleanFill } from "@/lib/cv/render";
import { currentRebuild, scoreRebuiltPdf } from "@/lib/cv/rebuild";
import type { CvFills } from "@/lib/cv/schema";
import { MAX_DETAIL_ROUNDS, cleanAnswer, cleanJobText, customerSeesDelivery, extraOf } from "@/lib/cv/extra";
import { parseAnalysis } from "@/lib/cv/rebuild";
import { sendOwnerAlert } from "@/lib/cv/emails";

const DAY = 86_400_000;

async function deliveredRow(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) return null;
  const row = await prisma.cvReview.findUnique({ where: { token } });
  return row && customerSeesDelivery(row) ? row : null;
}

export type EditInput = {
  contact: { name?: string; email?: string; phone?: string; location?: string };
  headline: string;
  summary: string;
  skills: string[];
  experience: { bullets: string[] }[];
  links: string[];
  reset?: boolean;
};

const clip = (v: unknown, max: number) => cleanFill(v, max);
const list = (v: unknown, max: number, each: number) => (Array.isArray(v) ? v.slice(0, max).map((x) => clip(x, each)).filter(Boolean) : []);

/**
 * "Adjust my CV": the person edits the text of their own CV. Plain text, cleaned again here, never sent to the model.
 * The PDF is built on request, so the next download already has the changes. Up to REBUILD.maxRegens saves in 14 days.
 */
export async function saveCvEdits(token: string, input: EditInput): Promise<{ ok: boolean; code?: "limit" | "window" | "generic" }> {
  const row = await deliveredRow(token);
  if (!row) return { ok: false, code: "generic" };
  if (Date.now() - row.deliveredAt!.getTime() > REBUILD.regenDays * DAY) return { ok: false, code: "window" };
  if (row.regenCount >= REBUILD.maxRegens) return { ok: false, code: "limit" };
  const cur = currentRebuild({ ...row, fills: null });
  if (!cur) return { ok: false, code: "generic" };

  const prev = (row.fills ?? {}) as CvFills;
  // "Restore" drops the edits but keeps what the PDF needs from the original CV (name, phone, links), which is deleted soon after delivery.
  const fills: CvFills = input.reset
    ? { contact: prev.contact, autoLinks: prev.autoLinks, extra: prev.extra }
    : {
        ...prev,
        contact: cleanContact(input.contact),
        edits: {
          headline: clip(input.headline, 120) || undefined,
          summary: clip(input.summary, 600) || undefined,
          skills: list(input.skills, 30, 60),
          experience: cur.doc.experience.map((_, i) => ({ bullets: list(input.experience?.[i]?.bullets, 8, 300) })),
          links: (Array.isArray(input.links) ? input.links : []).map((x) => String(x ?? "").trim().replace(/^https?:\/\//i, "")).filter((x) => x.length <= 200 && /^[\w.\-/:%@?=&#+~]+$/.test(x) && x.includes(".")).slice(0, 6),
        },
      };
  await prisma.cvReview.update({ where: { id: row.id }, data: { fills: fills as unknown as Prisma.InputJsonValue, regenCount: { increment: 1 } } });
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true };
}

/** One free re-check of the corrected CV within 14 days: the same rule checklist, run over the generated PDF. */
export async function recheckCv(token: string): Promise<{ ok: boolean; score?: number }> {
  const row = await deliveredRow(token);
  if (!row || row.recheckScore != null) return { ok: false };
  if (Date.now() - row.deliveredAt!.getTime() > REBUILD.regenDays * DAY) return { ok: false };
  const res = await scoreRebuiltPdf(row);
  if (!res) return { ok: false };
  await prisma.cvReview.update({ where: { id: row.id }, data: { recheckScore: res.score } });
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true, score: res.score };
}

export type DetailsInput = { answers: { id: string; answer: string; skipped?: "unknown" | "private" }[]; jobText?: string };

/**
 * "Improve with more details": the customer answers the follow-up questions the report asked (every one is optional, "I don't know" and
 * "I prefer not to say" are valid) and may paste a job posting. Nothing runs by itself: the owner is told and decides whether to re-run the analysis.
 */
export async function submitCvDetails(token: string, input: DetailsInput): Promise<{ ok: boolean; code?: "limit" | "window" | "empty" | "generic" }> {
  const row = await deliveredRow(token);
  if (!row || row.status !== "DELIVERED_PAID") return { ok: false, code: "generic" };
  // The original CV text is deleted a week after delivery; the analysis cannot be repeated without it.
  if (!row.extractedText || Date.now() - row.deliveredAt!.getTime() > REBUILD.regenDays * DAY) return { ok: false, code: "window" };
  const prev = (row.fills ?? {}) as CvFills;
  const extra = extraOf(prev);
  if ((extra.rounds ?? 0) >= MAX_DETAIL_ROUNDS) return { ok: false, code: "limit" };
  const questions = new Map((parseAnalysis(row.aiResult)?.followUps ?? []).map((q) => [q.id, q.question]));
  const answers = (Array.isArray(input.answers) ? input.answers : [])
    .filter((a) => questions.has(String(a.id)))
    .slice(0, 3)
    .map((a) => ({ id: String(a.id), question: questions.get(String(a.id))!, answer: a.skipped ? "" : cleanAnswer(String(a.answer ?? "")), ...(a.skipped === "unknown" || a.skipped === "private" ? { skipped: a.skipped } : {}) }))
    .filter((a) => a.answer || a.skipped);
  const jobText = cleanJobText(String(input.jobText ?? ""));
  if (!answers.some((a) => a.answer) && !jobText) return { ok: false, code: "empty" };
  const fills: CvFills = { ...prev, extra: { ...extra, answers, ...(jobText ? { jobText } : {}), rounds: (extra.rounds ?? 0) + 1, submittedAt: new Date().toISOString() } };
  await prisma.cvReview.update({ where: { id: row.id }, data: { fills: fills as unknown as Prisma.InputJsonValue } });
  await prisma.cvEvent.create({ data: { cvId: row.id, to: "DETAILS_SUBMITTED", note: `${answers.filter((a) => a.answer).length} answers${jobText ? " + job posting" : ""}` } }).catch(() => {});
  await sendOwnerAlert("CV Rebuild: a customer added details", `Request ${row.id} sent ${answers.filter((a) => a.answer).length} answer(s)${jobText ? " and a job posting" : ""}. Review them and press "Re-run with the customer's details": /admin/cv/${row.id}`).catch(() => {});
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true };
}


export type BulletOverrides = Record<string, string>;

/** The delivered CV with the person's per-bullet choices applied. Keys are "experience.bullet" positions in the current document. */
function withOverrides(row: NonNullable<Awaited<ReturnType<typeof deliveredRow>>>, overrides: BulletOverrides) {
  const cur = currentRebuild(row);
  if (!cur) return null;
  const experience = cur.doc.experience.map((e, i) => ({ ...e, bullets: e.bullets.map((b, j) => (overrides[`${i}.${j}`] !== undefined ? cleanFill(overrides[`${i}.${j}`], 300) || b : b)) }));
  return { cur, doc: { ...cur.doc, experience } };
}

async function qualityScore(row: { targetField: string; country: string }, doc: import("@/lib/cv/render").CvDoc, contact: import("@/lib/cv/render").Contact) {
  const { analyzeCv } = await import("@/lib/cv/analyze");
  const { extractPasted } = await import("@/lib/cv/extract");
  const { docToText } = await import("@/lib/cv/render");
  const { isTargetField } = await import("@/lib/cv/constants");
  const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
  return analyzeCv(extractPasted(docToText(doc, contact).padEnd(220, " ")), { field, country: row.country, fileType: "text" }).score;
}

/** What the choices would score with the same rules as a re-check. Pure: nothing is saved and no update is used. */
export async function previewBulletChoices(token: string, overrides: BulletOverrides): Promise<{ ok: boolean; score?: number; delta?: number }> {
  const row = await deliveredRow(token);
  if (!row || typeof overrides !== "object" || overrides === null) return { ok: false };
  const next = withOverrides(row, overrides);
  if (!next) return { ok: false };
  const [before, after] = await Promise.all([qualityScore(row, next.cur.doc, next.cur.contact), qualityScore(row, next.doc, next.cur.contact)]);
  return { ok: true, score: after, delta: after - before };
}

/** Saves the per-bullet choices as one update (it counts once against the update limit, however many bullets changed). */
export async function saveBulletChoices(token: string, overrides: BulletOverrides): Promise<{ ok: boolean; code?: "limit" | "window" | "generic" }> {
  const row = await deliveredRow(token);
  if (!row || row.status !== "DELIVERED_PAID") return { ok: false, code: "generic" };
  if (Date.now() - row.deliveredAt!.getTime() > REBUILD.regenDays * DAY) return { ok: false, code: "window" };
  if (row.regenCount >= REBUILD.maxRegens) return { ok: false, code: "limit" };
  const next = withOverrides(row, overrides ?? {});
  if (!next) return { ok: false, code: "generic" };
  const prev = (row.fills ?? {}) as CvFills;
  const fills: CvFills = { ...prev, edits: { ...prev.edits, experience: next.doc.experience.map((e) => ({ bullets: e.bullets })) } };
  await prisma.cvReview.update({ where: { id: row.id }, data: { fills: fills as unknown as Prisma.InputJsonValue, regenCount: { increment: 1 } } });
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true };
}

/** The PDF layout: one of three one-column templates. A layout change is not a text edit, so it does not count against the update limit. */
export async function saveCvTemplate(token: string, template: string): Promise<{ ok: boolean }> {
  const row = await deliveredRow(token);
  const { PDF_TEMPLATES } = await import("@/lib/cv/pdf");
  if (!row || row.status !== "DELIVERED_PAID" || !(PDF_TEMPLATES as string[]).includes(template)) return { ok: false };
  const prev = (row.fills ?? {}) as CvFills;
  await prisma.cvReview.update({ where: { id: row.id }, data: { fills: { ...prev, template } as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true };
}

/** Saves which parts of the reviewed CV the customer takes over the one they built. Names, dates, companies and order stay theirs. */
export async function saveWizardPicks(token: string, picks: import("@/lib/cv/wizard-doc").WizardPicks): Promise<{ ok: boolean }> {
  const row = await deliveredRow(token);
  const { cleanPicks, wizardParts } = await import("@/lib/cv/wizard-doc");
  if (!row || row.status !== "DELIVERED_PAID" || !wizardParts(row)) return { ok: false };
  const prev = (row.fills ?? {}) as CvFills;
  await prisma.cvReview.update({ where: { id: row.id }, data: { fills: { ...prev, wizardPicks: cleanPicks(picks) } as unknown as Prisma.InputJsonValue } });
  revalidatePath("/cv-review/r/[token]", "page");
  return { ok: true };
}
