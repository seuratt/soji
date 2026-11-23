"use server";

import { appDb } from "@/lib/app/db";
import { getLearner } from "@/lib/academy/session";
import { academyVisible } from "@/lib/academy/gate";
import { stepAccess } from "@/lib/academy/access";
import { QUIZ_PASS_PERCENT } from "@/lib/academy/access";
import { isCorrect, parseCorrect, percent, type Answer, type QType } from "@/lib/academy/grading";
import { parseOptions, pick } from "@/lib/academy/content";
import { academyLocale } from "@/lib/academy/locale";

export type StepResult = { ok: boolean; error?: "login" | "locked" | "unavailable" | "not_found" };

/** Marks a read/example step as done. Needs a signed-in learner who may open the step. */
export async function completeStep(stepId: string): Promise<StepResult> {
  if (!(await academyVisible())) return { ok: false, error: "unavailable" };
  const learner = await getLearner();
  if (!learner) return { ok: false, error: "login" };
  const step = await appDb().academyStep.findUnique({ where: { id: stepId }, include: { module: { select: { free: true, published: true } } } });
  if (!step || !step.module.published) return { ok: false, error: "not_found" };
  if (step.kind === "quiz") return { ok: false, error: "not_found" }; // quizzes are passed, not clicked
  if (stepAccess({ learner, moduleFree: step.module.free, stepFree: step.free }) === "locked") return { ok: false, error: "locked" };
  await appDb().academyStepProgress.upsert({ where: { learnerId_stepId: { learnerId: learner.id, stepId } }, update: {}, create: { learnerId: learner.id, stepId } });
  await syncModuleProgress(learner.id, step.moduleId);
  return { ok: true };
}

/** A module is complete when all its steps are done. Stored for the dashboard and the exam gate. */
async function syncModuleProgress(learnerId: string, moduleId: string, bestScore?: number) {
  const [steps, done] = await Promise.all([
    appDb().academyStep.findMany({ where: { moduleId }, select: { id: true } }),
    appDb().academyStepProgress.findMany({ where: { learnerId, step: { moduleId } }, select: { stepId: true } }),
  ]);
  const doneSet = new Set(done.map((d) => d.stepId));
  const complete = steps.length > 0 && steps.every((s) => doneSet.has(s.id));
  const prev = await appDb().academyProgress.findUnique({ where: { learnerId_moduleId: { learnerId, moduleId } } });
  await appDb().academyProgress.upsert({
    where: { learnerId_moduleId: { learnerId, moduleId } },
    update: { completedAt: complete ? (prev?.completedAt ?? new Date()) : null, ...(bestScore !== undefined ? { bestScore: Math.max(prev?.bestScore ?? 0, bestScore) } : {}) },
    create: { learnerId, moduleId, completedAt: complete ? new Date() : null, bestScore: bestScore ?? 0 },
  });
}

export type QuizResult =
  | { ok: false; error: "login" | "locked" | "unavailable" | "not_found" | "invalid" }
  | { ok: true; score: number; passed: boolean; results: { id: string; right: boolean; explanation: string; correct: number[] }[] };

/** Grades a module quiz on the server. 70% completes the quiz step; tries are unlimited. The module quiz may show the right answers: it is practice, not the exam. */
export async function submitQuiz(stepId: string, answers: Record<string, Answer>, locale: string): Promise<QuizResult> {
  if (!(await academyVisible())) return { ok: false, error: "unavailable" };
  const learner = await getLearner();
  if (!learner) return { ok: false, error: "login" };
  const step = await appDb().academyStep.findUnique({ where: { id: stepId }, include: { module: { select: { id: true, free: true, published: true } } } });
  if (!step || step.kind !== "quiz" || !step.module.published) return { ok: false, error: "not_found" };
  if (stepAccess({ learner, moduleFree: step.module.free, stepFree: step.free }) === "locked") return { ok: false, error: "locked" };
  const questions = await appDb().academyQuestion.findMany({ where: { moduleId: step.moduleId, published: true }, include: { translations: true } });
  if (questions.length === 0 || !answers || typeof answers !== "object") return { ok: false, error: "invalid" };
  const l = academyLocale(locale);
  let right = 0;
  const results = questions.map((q) => {
    const t = pick(q.translations, l);
    const correct = parseCorrect(q.correct, q.type as QType) ?? [];
    const ok = !!t && isCorrect(q.type as QType, correct, answers[q.id], parseOptions(t.options).length);
    if (ok) right++;
    return { id: q.id, right: ok, explanation: t?.explanation ?? "", correct };
  });
  const score = percent(right, questions.length);
  const passed = score >= QUIZ_PASS_PERCENT;
  if (passed) {
    await appDb().academyStepProgress.upsert({ where: { learnerId_stepId: { learnerId: learner.id, stepId } }, update: {}, create: { learnerId: learner.id, stepId } });
  }
  await syncModuleProgress(learner.id, step.moduleId, score);
  return { ok: true, score, passed, results };
}

/** The learner decides whether the public verification page shows the full name (default: initials only). */
export async function setShowFullName(show: boolean): Promise<void> {
  const learner = await getLearner();
  if (!learner) return;
  await appDb().academyLearner.update({ where: { id: learner.id }, data: { showFullName: !!show } });
}
