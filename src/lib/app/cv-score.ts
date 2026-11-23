import { parse } from "@/lib/cv/rules";
import { analyzeCv, type CvAnalysis } from "@/lib/cv/analyze";
import { CATEGORY_KEY, QUALITY_CATEGORIES } from "@/lib/cv/score";
import { fill, ruleText } from "@/lib/cv/i18n";
import { docToText, cvSectionLabels, type Contact, type CvDoc } from "@/lib/cv/render";
import { AI_ROLES, REMOTE_ROLES, isTargetField, type TargetField } from "@/lib/cv/constants";
import type { ExtractResult } from "@/lib/cv/extract";

/**
 * Score of one CV version (spec CV IA §6): the CV Review rule engine run on the version's own text, no AI, no quota.
 * A version is not a file, so the file rules (no text layer, images, file name, file size) cannot fire: the text is built
 * with a text layer, no images, and fileType "text" with no name or size. Section titles follow the version's language,
 * so the engine finds the sections it looks for.
 */
export type ScoreCtx = { field: TargetField; country: string; goal: "ai_training" | "remote_general" | "both" | null };
export type ScoreFinding = { id: string; severity: "critical" | "warning" | "info"; title: string; why: string; fix: string };
/** `score` is null when the version has too little text to judge (fewer than 3 bullet points): a number would flatter it. */
export type DocScore = { score: number | null; insufficient: boolean; categories: { key: string; score: number; max: number }[]; findings: ScoreFinding[] };
/**
 * Too little to judge: fewer than 3 bullet points. Counted on the text itself, in every language: the engine only flags
 * "insufficient" for EN/PT/ES, so a one-bullet FR/DE/IT version used to get a flattering score (bug seen 2026-11-12: 91).
 */
const tooThin = (a: CvAnalysis, text: string) => a.assessment?.impact === "insufficient" || parse(text).bullets.length < 3;

/** File-only rules: never counted against a version (they judge an uploaded file, not the words). */
export const FILE_RULES = new Set(["R-A01", "R-A07", "R-A08"]);

export function scoreCtxFrom(p: { targetField?: string | null; country?: string | null; targetRoles?: unknown } | null): ScoreCtx {
  const roles = Array.isArray(p?.targetRoles) ? (p!.targetRoles as string[]) : [];
  const ai = roles.some((r) => (AI_ROLES as readonly string[]).includes(r));
  const remote = roles.some((r) => (REMOTE_ROLES as readonly string[]).includes(r));
  return {
    field: p?.targetField && isTargetField(p.targetField) ? p.targetField : "other_expert",
    country: p?.country ?? "",
    goal: ai && remote ? "both" : ai ? "ai_training" : remote ? "remote_general" : null,
  };
}

export function analyzeDoc(doc: CvDoc, contact: Contact, locale: string, ctx: ScoreCtx): CvAnalysis {
  const text = docToText(doc, contact, undefined, cvSectionLabels(locale));
  const extract: ExtractResult = {
    text,
    pages: Math.max(1, Math.ceil(text.length / 3000)),
    imageCount: 0,
    firstPageImages: [],
    hasTextLayer: true,
    producer: null,
    urls: doc.links ?? [],
    flags: [],
  };
  return analyzeCv(extract, { field: ctx.field, country: ctx.country, fileType: "text", fileName: null, fileSize: null, goal: ctx.goal });
}

/** Score + categories + the findings worth showing (most serious first), in the person's app language. */
export function scoreDoc(doc: CvDoc, contact: Contact, docLocale: string, ctx: ScoreCtx, uiLocale = "en", top = 8): DocScore {
  const a = analyzeDoc(doc, contact, docLocale, ctx);
  const thin = tooThin(a, docToText(doc, contact, undefined, cvSectionLabels(docLocale)));
  const order = { critical: 0, warning: 1, info: 2 } as const;
  const findings = a.findings
    .filter((f) => !f.advisory && !FILE_RULES.has(f.id))
    .sort((x, y) => order[x.severity] - order[y.severity] || y.penalty - x.penalty)
    .slice(0, top)
    .flatMap((f) => {
      const t = ruleText(uiLocale, f.id);
      if (!t) return [];
      const p = (f.params ?? {}) as Record<string, string | number>;
      return [{ id: f.id, severity: f.severity, title: fill(t.title, p), why: fill(t.why, p), fix: fill(t.fix, p) }];
    });
  return {
    score: thin ? null : a.score,
    insufficient: thin,
    categories: QUALITY_CATEGORIES.map((c) => ({ key: CATEGORY_KEY[c], score: a.categories[c].score, max: a.categories[c].max })),
    findings,
  };
}

/** Score only, never throws: a failure leaves the score empty and is logged (spec §6.2: saving is never blocked). */
export function safeScore(doc: CvDoc, contact: Contact, docLocale: string, ctx: ScoreCtx): number | null {
  try {
    const a = analyzeDoc(doc, contact, docLocale, ctx);
    return tooThin(a, docToText(doc, contact, undefined, cvSectionLabels(docLocale))) ? null : a.score;
  } catch (e) {
    console.error("[app] cv score failed", e instanceof Error ? e.message : e);
    return null;
  }
}
