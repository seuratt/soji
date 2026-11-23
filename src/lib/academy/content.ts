import { appDb } from "@/lib/app/db";
import { academyLocale } from "./locale";
import { type QType } from "./grading";

type Tr<T extends { locale: string }> = T[];
const pick = <T extends { locale: string }>(list: Tr<T>, locale: string): T | undefined => list.find((t) => t.locale === locale) ?? list.find((t) => t.locale === "en") ?? list[0];

export type CourseStep = { id: string; order: number; kind: "read" | "example" | "quiz"; free: boolean; title: string };
export type CourseModule = { id: string; slug: string; order: number; free: boolean; minutes: number; title: string; summary: string; goals: string; steps: CourseStep[] };

/** The published course: titles and summaries only, never a step body. */
export async function getCourse(locale: string): Promise<CourseModule[]> {
  const l = academyLocale(locale);
  const rows = await appDb().academyModule.findMany({
    where: { published: true },
    orderBy: { order: "asc" },
    include: { translations: true, steps: { orderBy: { order: "asc" }, include: { translations: { select: { locale: true, title: true } } } } },
  });
  return rows.map((m) => {
    const t = pick(m.translations, l);
    return {
      id: m.id, slug: m.slug, order: m.order, free: m.free, minutes: m.minutes,
      title: t?.title ?? m.slug, summary: t?.summary ?? "", goals: t?.goals ?? "",
      steps: m.steps.map((s) => ({ id: s.id, order: s.order, kind: s.kind as CourseStep["kind"], free: s.free, title: pick(s.translations, l)?.title ?? s.kind })),
    };
  });
}

/** The body of one step. The caller must already have checked access (see access.ts); this only reads. */
export async function getStepBody(stepId: string, locale: string) {
  const t = await appDb().academyStepTranslation.findMany({ where: { stepId } });
  return pick(t, academyLocale(locale)) ?? null;
}

export type QuizQuestion = { id: string; type: QType; prompt: string; options: string[] };

const parseOptions = (raw: string): string[] => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

/** Questions of a module quiz, WITHOUT the right answers (those never leave the server before grading). */
export async function getQuizQuestions(moduleId: string, locale: string): Promise<QuizQuestion[]> {
  const rows = await appDb().academyQuestion.findMany({ where: { moduleId, published: true }, include: { translations: true }, orderBy: { id: "asc" } });
  return rows.flatMap((q) => {
    const t = pick(q.translations, academyLocale(locale));
    return t ? [{ id: q.id, type: q.type as QType, prompt: t.prompt, options: parseOptions(t.options) }] : [];
  });
}

export { parseOptions, pick };
