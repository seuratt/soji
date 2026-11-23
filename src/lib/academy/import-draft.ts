import { appDb } from "@/lib/app/db";
import type { PrismaClient } from "@prisma/client";
import { DRAFT_MODULES, DRAFT_QUESTIONS } from "./draft-content";

const LOCALES = ["en", "pt", "es"] as const;
const EXAM_MARK = "academy_draft_exam";
const modMark = (slug: string) => `academy_draft_module:${slug}`;

export type ImportResult = { modulesAdded: number; questionsAdded: number; skippedModules: string[] };

/**
 * Adds the drafted course to the database as UNPUBLISHED modules and questions (a person reviews and publishes them in the admin editor).
 * Safe to run again: a module that was already imported (even if edited or deleted since) is never created twice, and its questions are not duplicated.
 * Never overwrites anything that is already there.
 */
export async function importDraftContent(prisma: Pick<PrismaClient, "academyModule" | "academyStep" | "academyStepTranslation" | "academyModuleTranslation" | "academyQuestion" | "academyQuestionTranslation" | "appSetting">): Promise<ImportResult> {
  const res: ImportResult = { modulesAdded: 0, questionsAdded: 0, skippedModules: [] };
  const done = new Set((await prisma.appSetting.findMany({ where: { key: { startsWith: "academy_draft" } } })).map((r) => r.key));
  const mark = (key: string) => prisma.appSetting.upsert({ where: { key }, update: { value: new Date().toISOString() }, create: { key, value: new Date().toISOString() } });

  const questionRows = async (moduleId: string | null, list: typeof DRAFT_QUESTIONS) => {
    for (const d of list) {
      const row = await appDb().academyQuestion.create({ data: { moduleId, type: d.type, correct: JSON.stringify(d.type === "single" ? d.correct[0] : d.correct), inExam: true, published: false } });
      for (const l of LOCALES) await appDb().academyQuestionTranslation.create({ data: { questionId: row.id, locale: l, prompt: d.t[l].prompt, options: JSON.stringify(d.t[l].options), explanation: d.t[l].explanation, topic: d.t[l].topic } });
      res.questionsAdded++;
    }
  };

  for (const m of DRAFT_MODULES) {
    const existing = await appDb().academyModule.findUnique({ where: { slug: m.slug }, select: { id: true } });
    if (existing || done.has(modMark(m.slug))) {
      res.skippedModules.push(m.slug);
      continue;
    }
    const mod = await appDb().academyModule.create({ data: { slug: m.slug, order: m.order, free: m.free, minutes: m.minutes, published: false } });
    for (const l of LOCALES) await appDb().academyModuleTranslation.create({ data: { moduleId: mod.id, locale: l, ...m.text[l] } });
    const steps = [
      { order: 1, kind: "read", free: !m.free, tr: m.read },
      { order: 2, kind: "example", free: false, tr: m.example },
      { order: 3, kind: "quiz", free: false, tr: { en: { title: "Quiz", body: "" }, pt: { title: "Quiz", body: "" }, es: { title: "Quiz", body: "" } } },
    ];
    for (const s of steps) {
      const step = await appDb().academyStep.create({ data: { moduleId: mod.id, order: s.order, kind: s.kind, free: s.free } });
      for (const l of LOCALES) await appDb().academyStepTranslation.create({ data: { stepId: step.id, locale: l, title: s.tr[l].title, body: s.tr[l].body } });
    }
    await questionRows(mod.id, DRAFT_QUESTIONS.filter((q) => q.module === m.slug));
    await mark(modMark(m.slug));
    res.modulesAdded++;
  }
  if (!done.has(EXAM_MARK)) {
    await questionRows(null, DRAFT_QUESTIONS.filter((q) => q.module === null));
    await mark(EXAM_MARK);
  }
  return res;
}

/** What an import would add right now (for the admin button label). */
export async function draftImportStatus(prisma: Pick<PrismaClient, "academyModule" | "appSetting">) {
  const done = new Set((await prisma.appSetting.findMany({ where: { key: { startsWith: "academy_draft" } } })).map((r) => r.key));
  const existing = new Set((await appDb().academyModule.findMany({ select: { slug: true } })).map((m) => m.slug));
  const missing = DRAFT_MODULES.filter((m) => !existing.has(m.slug) && !done.has(modMark(m.slug))).length;
  const examPending = !done.has(EXAM_MARK);
  return { missing, examPending, total: DRAFT_MODULES.length, questions: DRAFT_QUESTIONS.length };
}
