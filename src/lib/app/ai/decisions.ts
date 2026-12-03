import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { loadScoreCtx } from "@/lib/app/cv-score-ctx";
import { safeScore } from "@/lib/app/cv-score";
import { docToText, type CvDoc } from "@/lib/cv/render";
import { CV_SECTION_LABELS, isCvDocLocale } from "@/lib/cv/cv-options";
import { confirmFlagIn } from "./flags";
import { applyDecisions, cleanDeclined, cvChanges, editedChanges, whysFrom, type AiChange, type AiWhy } from "./changes";

/**
 * APP-557/558 · per-change accept / decline on an AI version (job-tailored `AI_JOB` or improved `AI_REVIEW`). The parent
 * version is the "before" and is never written; the AI's own result is kept in `aiDoc` the first time, so a declined change
 * can be accepted again. Translations (`AI_LANG`) are not offered here: every line changes on purpose.
 *
 * Fix round 1:
 * - I1: a version in another language than its parent is decided as a whole ("Aceitar tudo" / "Recusar tudo"), never per
 *   field, so a CV never mixes two languages. "Recusar tudo" puts the parent back whole (its language included).
 * - Lead 1: `edited` marks the changes the person edited by hand in the editor; the UI asks before a decision discards them.
 * - Lead 2: the job preparation's own reasons (`report.changes[].why`, worker a96f626) are shown when they exist.
 */
export type ChangeReview = {
  versionId: string;
  changes: AiChange[];
  declined: string[];
  /** Changes whose current text differs from what the decisions alone would give (hand edits in the editor). */
  edited: string[];
  /** "field" = one decision per change; "whole" = the CV is in another language than its source (I1). */
  mode: "field" | "whole";
  /** "Recusar tudo" in another language: the person applies with the original CV (the parent version). */
  useSource: boolean;
  sourceVersionId: string;
  /** The version's language has no checker score (FR/DE/IT, M4). */
  noScore: boolean;
  score: number | null;
  parentScore: number | null;
  /** QA R2-M1: the CV as plain text after this decision (the review's preview), in the version's language. */
  cvText?: string;
};
const DECIDABLE = ["AI_JOB", "AI_REVIEW"];
/** Languages the rule engine scores (M4). */
export const SCORED_LOCALES = ["pt", "en", "es"];
export const ALL = "*";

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
  const doc = parse(v.doc);
  if (!parent || !source || !ai || !doc) return null;
  // The AI's own reasons: the REVIEW request's report, or the job preparation's (worker a96f626).
  let report: unknown = null;
  if (v.aiRequestId) report = (await appDb().aiCvRequest.findFirst({ where: { id: v.aiRequestId, accountId }, select: { report: true } }))?.report;
  else if (v.source === "AI_JOB") report = (await appDb().jobPrep.findFirst({ where: { resultVersionId: v.id, accountId }, select: { report: true } }))?.report;
  const whys: AiWhy[] = whysFrom(report);
  const changes = cvChanges(source, ai, whys);
  const declined = cleanDeclined(changes, v.aiDeclined);
  const whole = v.locale !== parent.locale;
  return { v, parent, source, ai, doc, changes, declined, whole };
}

function view(x: NonNullable<Awaited<ReturnType<typeof load>>>, declined: string[], doc: CvDoc, score: number | null): ChangeReview {
  return {
    versionId: x.v.id,
    changes: x.changes,
    declined,
    edited: editedChanges(x.changes, x.source, x.ai, declined, doc),
    mode: x.whole ? "whole" : "field",
    useSource: x.whole && x.changes.length > 0 && declined.length === x.changes.length,
    sourceVersionId: x.parent.id,
    noScore: !SCORED_LOCALES.includes(x.v.locale),
    score,
    parentScore: x.parent.score,
    // "Recusar tudo" in another language: the person applies with the original, so the preview shows the original.
    cvText: x.whole && x.changes.length > 0 && declined.length === x.changes.length ? docToText(x.source, {}, undefined, labelsFor(x.parent.locale)) : docToText(doc, {}, undefined, labelsFor(x.v.locale)),
  };
}
const labelsFor = (l: string) => CV_SECTION_LABELS[isCvDocLocale(l) ? l : "en"];

export async function changeReview(accountId: string, versionId: string): Promise<ChangeReview | null> {
  const x = await load(accountId, versionId);
  return x ? view(x, x.declined, x.doc, x.v.score) : null;
}

/**
 * Accepts or declines one change (or, with id "*", all of them): rebuilds the version from the AI result and the parent and
 * scores it again (rules only). In "whole" mode only "*" is accepted. Hand edits in other changes are kept.
 */
export async function setChangeDecision(accountId: string, versionId: string, changeId: string, accept: boolean): Promise<ChangeReview | null> {
  const x = await load(accountId, versionId);
  if (!x) return null;
  if (changeId !== ALL && (x.whole || !x.changes.some((c) => c.id === changeId))) return null;
  const ids = x.changes.map((c) => c.id);
  const declined = changeId === ALL ? (accept ? [] : ids) : accept ? x.declined.filter((id) => id !== changeId) : [...new Set([...x.declined, changeId])];
  // Hand edits of the other changes stay: start from the current document, re-apply only the change(s) decided now.
  const touched = changeId === ALL ? ids : [changeId];
  const fresh = applyDecisions(x.source, x.ai, declined);
  const doc: CvDoc = { ...x.doc };
  for (const id of touched) {
    if (id === "headline") doc.headline = fresh.headline;
    else if (id === "summary") doc.summary = fresh.summary;
    else if (id === "skills") doc.skills = fresh.skills;
    else if (id.startsWith("bullets:")) {
      const i = Number(id.slice(8));
      doc.experience = doc.experience.map((e, j) => (j === i && fresh.experience[i] ? { ...e, bullets: fresh.experience[i]!.bullets } : e));
    }
  }
  // I1: in another language the version is never rebuilt from two languages: it stays the AI's whole; "Recusar tudo" means
  // "use my original CV" (the caller applies with the parent, see `useSource`).
  const finalDoc = x.whole ? x.ai : doc;
  const locale = x.v.locale;
  const acc = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { name: true, email: true } });
  const score = acc ? safeScore(finalDoc, { name: acc.name || undefined, email: acc.email }, locale, await loadScoreCtx(accountId)) : x.v.score;
  await appDb().cvVersion.update({
    where: { id: x.v.id },
    data: {
      doc: finalDoc as unknown as Prisma.InputJsonValue,
      aiDoc: (x.v.aiDoc ?? x.v.doc) as Prisma.InputJsonValue,
      aiDeclined: declined as unknown as Prisma.InputJsonValue,
      score,
      scoreAt: new Date(),
    },
  });
  return view(x, declined, finalDoc, score);
}

/** APP-558 · "Está certo" on a name to confirm in an AI version (flags of the request that made it). Free, no AI. */
export async function confirmVersionFlag(accountId: string, versionId: string, id: string): Promise<boolean> {
  const v = await appDb().cvVersion.findFirst({ where: { id: versionId, accountId }, select: { id: true, aiRequestId: true, confirmedFlags: true } });
  if (!v?.aiRequestId) return false;
  const req = await appDb().aiCvRequest.findFirst({ where: { id: v.aiRequestId, accountId }, select: { report: true } });
  const next = confirmFlagIn("cv", (req?.report as { flags?: unknown } | null)?.flags, v.confirmedFlags, id);
  if (!next) return false;
  await appDb().cvVersion.update({ where: { id: v.id }, data: { confirmedFlags: next as unknown as Prisma.InputJsonValue } });
  return true;
}
