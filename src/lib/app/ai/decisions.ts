import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import type { CvDoc } from "@/lib/cv/render";
import { applyDecisions, cleanDeclined, cvChanges, type AiChange, type AiWhy } from "./changes";

/**
 * APP-557/558 · per-change accept / decline on an AI version (job-tailored `AI_JOB` or improved `AI_REVIEW`). The parent
 * version is the "before" and is never written; the AI's own result is kept in `aiDoc` the first time, so a declined change
 * can be accepted again. Translations (`AI_LANG`) are not offered here: every line changes on purpose.
 */
export type ChangeReview = { versionId: string; changes: AiChange[]; declined: string[]; score: number | null; parentScore: number | null };
const DECIDABLE = ["AI_JOB", "AI_REVIEW"];

const parse = (v: unknown) => {
  const d = cvDocSchema.safeParse(v);
  return d.success ? (d.data as CvDoc) : null;
};

async function load(accountId: string, versionId: string) {
  const v = await appDb().cvVersion.findFirst({ where: { id: versionId, accountId, source: { in: DECIDABLE } } });
  if (!v?.parentId) return null;
  const parent = await appDb().cvVersion.findFirst({ where: { id: v.parentId, accountId } });
  const source = parent ? parse(parent.doc) : null;
  const ai = parse(v.aiDoc ?? v.doc);
  if (!parent || !source || !ai) return null;
  // REVIEW: the AI's own reasons per field (job preparations give none).
  let whys: AiWhy[] = [];
  if (v.aiRequestId) {
    const req = await appDb().aiCvRequest.findFirst({ where: { id: v.aiRequestId, accountId }, select: { report: true } });
    const ch = (req?.report as { changes?: unknown } | null)?.changes;
    if (Array.isArray(ch)) whys = ch.filter((c): c is AiWhy => !!c && typeof c.why === "string" && typeof c.field === "string");
  }
  return { v, parent, source, ai, changes: cvChanges(source, ai, whys) };
}

export async function changeReview(accountId: string, versionId: string): Promise<ChangeReview | null> {
  const x = await load(accountId, versionId);
  if (!x) return null;
  return { versionId, changes: x.changes, declined: cleanDeclined(x.changes, x.v.aiDeclined), score: x.v.score, parentScore: x.parent.score };
}

/** Accepts or declines one change: rebuilds the version from the AI result and the parent, and scores it again (rules only). */
export async function setChangeDecision(accountId: string, versionId: string, changeId: string, accept: boolean): Promise<ChangeReview | null> {
  const x = await load(accountId, versionId);
  if (!x || !x.changes.some((c) => c.id === changeId)) return null;
  const now = cleanDeclined(x.changes, x.v.aiDeclined);
  const declined = accept ? now.filter((id) => id !== changeId) : [...new Set([...now, changeId])];
  const doc = applyDecisions(x.source, x.ai, declined);
  const acc = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { name: true, email: true } });
  const score = acc ? safeScore(doc, { name: acc.name || undefined, email: acc.email }, x.v.locale, await loadScoreCtx(accountId)) : x.v.score;
  await appDb().cvVersion.update({
    where: { id: x.v.id },
    data: {
      doc: doc as unknown as Prisma.InputJsonValue,
      aiDoc: (x.v.aiDoc ?? x.v.doc) as Prisma.InputJsonValue,
      aiDeclined: declined as unknown as Prisma.InputJsonValue,
      score,
      scoreAt: new Date(),
    },
  });
  return { versionId, changes: x.changes, declined, score, parentScore: x.parent.score };
}
