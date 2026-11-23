"use server";

import { appDb } from "@/lib/app/db";
import { getLearner } from "@/lib/academy/session";
import { academyVisible } from "@/lib/academy/gate";
import { canTakeExam, EXAM, hasPaid } from "@/lib/academy/access";
import { drawExam, isCorrect, parseCorrect, percent, weakTopics, type Answer, type QType } from "@/lib/academy/grading";
import { parseOptions, pick } from "@/lib/academy/content";
import { academyLocale } from "@/lib/academy/locale";
import { issueCertificate } from "@/lib/academy/certificate";

export type ExamQuestion = { id: string; type: QType; prompt: string; options: string[] };
export type ExamState = { attemptId: string; endsAt: string; serverNow: string; questions: ExamQuestion[]; answers: Record<string, Answer>; attemptsUsed: number };
export type StartResult = { ok: true; state: ExamState } | { ok: false; error: "login" | "unavailable" | "not_paid" | "not_ready" | "no_attempts" | "already_passed" | "bank_small" | "name" };

const GRACE_MS = 15_000;
const MIN_BANK = 10;

async function readiness(learnerId: string) {
  const [modules, done] = await Promise.all([
    appDb().academyModule.findMany({ where: { published: true }, select: { id: true, order: true, published: true, steps: { select: { id: true, order: true } } } }),
    appDb().academyStepProgress.findMany({ where: { learnerId }, select: { stepId: true } }),
  ]);
  return { modules, done: new Set(done.map((d) => d.stepId)) };
}

/** Closes an attempt: grades it on the server, and issues the certificate on a pass. */
async function grade(attemptId: string) {
  const a = await appDb().academyAttempt.findUnique({ where: { id: attemptId }, include: { learner: true } });
  if (!a) return null;
  if (a.submittedAt) return a;
  const ids: string[] = JSON.parse(a.questionIds);
  const answers: Record<string, Answer> = a.answers ? JSON.parse(a.answers) : {};
  const rows = await appDb().academyQuestion.findMany({ where: { id: { in: ids } }, include: { translations: true } });
  const l = academyLocale(a.locale);
  const items = rows.map((q) => {
    const t = pick(q.translations, l);
    const correct = parseCorrect(q.correct, q.type as QType) ?? [];
    return { right: !!t && isCorrect(q.type as QType, correct, answers[q.id], parseOptions(t.options).length), topic: t?.topic ?? "" };
  });
  const score = percent(items.filter((i) => i.right).length, ids.length);
  const passed = ids.length > 0 && score >= EXAM.passPercent;
  const done = await appDb().academyAttempt.update({ where: { id: a.id }, data: { submittedAt: new Date(), score, passed, answers: JSON.stringify({ ...answers, __weak: weakTopics(items) }) } });
  if (passed && hasPaid(a.learner)) await issueCertificate({ id: a.learner.id, name: a.learner.name, locale: a.learner.locale });
  return done;
}

/** Starts the exam, or resumes the one in progress. The server decides who may sit it, which questions, and when time is up. */
export async function startExam(confirmedName: string): Promise<StartResult> {
  if (!(await academyVisible())) return { ok: false, error: "unavailable" };
  const learner = await getLearner();
  if (!learner) return { ok: false, error: "login" };
  if (!hasPaid(learner)) return { ok: false, error: "not_paid" };
  const { modules, done } = await readiness(learner.id);
  if (!canTakeExam(modules, done, learner)) return { ok: false, error: "not_ready" };
  if (await appDb().academyCertificate.findFirst({ where: { learnerId: learner.id, revokedAt: null } })) return { ok: false, error: "already_passed" };

  // An attempt whose time ran out is closed with what was saved.
  const open = await appDb().academyAttempt.findFirst({ where: { learnerId: learner.id, submittedAt: null }, orderBy: { startedAt: "desc" } });
  if (open && open.endsAt.getTime() + GRACE_MS < Date.now()) await grade(open.id);
  else if (open) return { ok: true, state: await stateOf(open.id, learner.locale) };

  const used = await appDb().academyAttempt.findMany({ where: { learnerId: learner.id }, select: { questionIds: true } });
  if (used.length >= EXAM.maxAttempts) return { ok: false, error: "no_attempts" };

  // The name is confirmed once, before the first attempt, and printed on the certificate.
  const name = String(confirmedName ?? "").trim().slice(0, 120);
  if (used.length === 0) {
    if (name.length < 2) return { ok: false, error: "name" };
    if (name !== learner.name) await appDb().academyLearner.update({ where: { id: learner.id }, data: { name } });
  }

  const l = academyLocale(learner.locale);
  const bank = await appDb().academyQuestion.findMany({ where: { published: true, inExam: true }, include: { translations: { select: { locale: true, topic: true } } } });
  const pool = bank.filter((q) => q.translations.length > 0).map((q) => ({ id: q.id, topic: pick(q.translations, l)?.topic ?? "" }));
  if (pool.length < MIN_BANK) return { ok: false, error: "bank_small" };
  const avoid = new Set<string>(used.flatMap((u) => JSON.parse(u.questionIds) as string[]));
  const questionIds = drawExam(pool, EXAM.questions, avoid);
  const attempt = await appDb().academyAttempt.create({ data: { learnerId: learner.id, endsAt: new Date(Date.now() + EXAM.minutes * 60_000), questionIds: JSON.stringify(questionIds), locale: l } });
  return { ok: true, state: await stateOf(attempt.id, learner.locale) };
}

/** What the browser gets: the questions and saved answers, never the right answers. */
async function stateOf(attemptId: string, locale: string): Promise<ExamState> {
  const a = await appDb().academyAttempt.findUniqueOrThrow({ where: { id: attemptId } });
  const ids: string[] = JSON.parse(a.questionIds);
  const rows = await appDb().academyQuestion.findMany({ where: { id: { in: ids } }, include: { translations: true } });
  const byId = new Map(rows.map((q) => [q.id, q]));
  const l = academyLocale(locale);
  const questions = ids.flatMap((id) => {
    const q = byId.get(id);
    const t = q && pick(q.translations, l);
    return q && t ? [{ id, type: q.type as QType, prompt: t.prompt, options: parseOptions(t.options) }] : [];
  });
  const answers: Record<string, Answer> = a.answers ? JSON.parse(a.answers) : {};
  delete (answers as Record<string, unknown>).__weak;
  const used = await appDb().academyAttempt.count({ where: { learnerId: a.learnerId } });
  return { attemptId: a.id, endsAt: a.endsAt.toISOString(), serverNow: new Date().toISOString(), questions, answers, attemptsUsed: used };
}

export async function saveExamAnswer(attemptId: string, questionId: string, answer: Answer): Promise<{ ok: boolean }> {
  const learner = await getLearner();
  if (!learner) return { ok: false };
  const a = await appDb().academyAttempt.findUnique({ where: { id: attemptId } });
  if (!a || a.learnerId !== learner.id || a.submittedAt || a.endsAt.getTime() + GRACE_MS < Date.now()) return { ok: false };
  if (!(JSON.parse(a.questionIds) as string[]).includes(questionId)) return { ok: false };
  const answers = a.answers ? JSON.parse(a.answers) : {};
  answers[questionId] = Array.isArray(answer) ? answer.filter((x) => Number.isInteger(x)).slice(0, 12) : Number.isInteger(answer) ? answer : null;
  await appDb().academyAttempt.update({ where: { id: a.id }, data: { answers: JSON.stringify(answers) } });
  return { ok: true };
}

export type SubmitResult = { ok: true; score: number; passed: boolean; weak: string[]; attemptsLeft: number; code: string | null } | { ok: false };

export async function submitExam(attemptId: string): Promise<SubmitResult> {
  const learner = await getLearner();
  if (!learner) return { ok: false };
  const a = await appDb().academyAttempt.findUnique({ where: { id: attemptId } });
  if (!a || a.learnerId !== learner.id) return { ok: false };
  const done = await grade(a.id);
  if (!done || done.score === null) return { ok: false };
  const stored = done.answers ? JSON.parse(done.answers) : {};
  const cert = done.passed ? await appDb().academyCertificate.findFirst({ where: { learnerId: learner.id, revokedAt: null }, select: { code: true } }) : null;
  const used = await appDb().academyAttempt.count({ where: { learnerId: learner.id } });
  return { ok: true, score: done.score, passed: !!done.passed, weak: (stored.__weak as string[]) ?? [], attemptsLeft: Math.max(0, EXAM.maxAttempts - used), code: cert?.code ?? null };
}
