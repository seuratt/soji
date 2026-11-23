/**
 * DEV ONLY. Fills the LOCAL database with a few draft modules and questions so the Academy can be walked through end to end.
 * Never run against production: the real content is written in the admin editor and reviewed by a person before it is published.
 * Run: npx tsx prisma/seed-academy-dev.ts   (refuses to run unless DATABASE_URL points at localhost)
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("Refusing to seed: DATABASE_URL is not local");
const prisma = new PrismaClient();

type Q = { type: "single" | "multiple" | "order"; correct: number[]; en: { prompt: string; options: string[]; explanation: string; topic: string } };

const MODULES = [
  { slug: "the-work", order: 1, free: true, minutes: 20, en: { title: "The work of evaluating AI", summary: "What AI evaluators do, and how platforms pay for it.", goals: "- Explain what an evaluation task is\n- Tell the common task types apart" }, pt: { title: "O trabalho de avaliar IA", summary: "O que fazem os avaliadores de IA e como as plataformas pagam.", goals: "- Explicar o que é uma tarefa de avaliação\n- Distinguir os tipos de tarefa mais comuns" } },
  { slug: "comparing-answers", order: 2, free: false, minutes: 40, en: { title: "Comparing answers and classifying errors", summary: "Judge two model answers and name what is wrong with them.", goals: "- Compare two answers against a rubric\n- Name the type of error" }, pt: { title: "Comparar respostas e classificar erros", summary: "Julgar duas respostas de um modelo e dizer o que está errado.", goals: "- Comparar duas respostas com uma rubrica\n- Nomear o tipo de erro" } },
];

const Q_BANK: { module: string | null; q: Q }[] = [
  ...[
    ["What does an AI evaluator mainly do?", ["Writes the model's code", "Judges model answers against clear criteria", "Sells AI products", "Repairs servers"], 1, "Evaluators judge outputs against criteria.", "Basics"],
    ["Which are common task types? (pick all)", ["Comparing two answers", "Writing a justification", "Repairing hardware", "Rating safety"], [0, 1, 3], "Hardware repair is not an evaluation task.", "Task types"],
    ["Why must a justification be specific?", ["To look longer", "So another person can check the judgement", "Because platforms pay by word", "It does not matter"], 1, "A checkable reason is the point.", "Justifications"],
    ["Put the steps in order: 1 read the task, 2 read both answers, 3 apply the rubric, 4 write the justification", ["Read the task", "Read both answers", "Apply the rubric", "Write the justification"], [0, 1, 2, 3], "The order keeps the judgement consistent.", "Process"],
  ].map(([prompt, options, correct, explanation, topic]) => ({ module: "the-work", q: { type: Array.isArray(correct) ? (prompt as string).startsWith("Put") ? "order" : "multiple" : "single", correct: Array.isArray(correct) ? (correct as number[]) : [correct as number], en: { prompt: prompt as string, options: options as string[], explanation: explanation as string, topic: topic as string } } as Q })),
  ...Array.from({ length: 14 }, (_, i): { module: string | null; q: Q } => ({
    module: i < 5 ? "comparing-answers" : null,
    q: { type: "single", correct: [i % 4], en: { prompt: `Sample exam question ${i + 1}: which option is right?`, options: ["Option A", "Option B", "Option C", "Option D"], explanation: "Draft question for development only.", topic: ["Rubrics", "Errors", "Safety", "Sources"][i % 4] } },
  })),
];

async function main() {
  for (const m of MODULES) {
    const mod = await prisma.academyModule.upsert({ where: { slug: m.slug }, update: { order: m.order, free: m.free, minutes: m.minutes, published: true }, create: { slug: m.slug, order: m.order, free: m.free, minutes: m.minutes, published: true } });
    for (const [loc, t] of [["en", m.en], ["pt", m.pt]] as const) await prisma.academyModuleTranslation.upsert({ where: { moduleId_locale: { moduleId: mod.id, locale: loc } }, update: t, create: { moduleId: mod.id, locale: loc, ...t } });
    const steps = [{ order: 1, kind: "read", free: !m.free }, { order: 2, kind: "example", free: false }, { order: 3, kind: "quiz", free: false }];
    for (const s of steps) {
      const step = await prisma.academyStep.upsert({ where: { moduleId_order: { moduleId: mod.id, order: s.order } }, update: { kind: s.kind, free: s.free }, create: { moduleId: mod.id, ...s } });
      const title = { read: "Read", example: "Worked examples", quiz: "Quiz" }[s.kind as "read"];
      const body = s.kind === "read" ? `## ${m.en.title}\n\nThis is a **draft** paragraph for development. ${m.en.summary}\n\n- First point\n- Second point\n\n> Real content is written and reviewed by a person before publishing.` : s.kind === "example" ? `## Worked example\n\nA short invented example, never a real platform test.\n\n1. Read the task.\n2. Compare the answers.\n3. Write a specific reason.` : "Quiz";
      await prisma.academyStepTranslation.upsert({ where: { stepId_locale: { stepId: step.id, locale: "en" } }, update: { title, body }, create: { stepId: step.id, locale: "en", title, body } });
      await prisma.academyStepTranslation.upsert({ where: { stepId_locale: { stepId: step.id, locale: "pt" } }, update: { title: { read: "Ler", example: "Exemplos", quiz: "Quiz" }[s.kind as "read"], body: body.replace("draft", "rascunho") }, create: { stepId: step.id, locale: "pt", title: { read: "Ler", example: "Exemplos", quiz: "Quiz" }[s.kind as "read"], body: body.replace("draft", "rascunho") } });
    }
  }
  await prisma.academyQuestion.deleteMany({});
  for (const { module, q } of Q_BANK) {
    const mod = module ? await prisma.academyModule.findUnique({ where: { slug: module } }) : null;
    const row = await prisma.academyQuestion.create({ data: { moduleId: mod?.id ?? null, type: q.type, correct: JSON.stringify(q.type === "single" ? q.correct[0] : q.correct), inExam: true, published: true } });
    await prisma.academyQuestionTranslation.create({ data: { questionId: row.id, locale: "en", prompt: q.en.prompt, options: JSON.stringify(q.en.options), explanation: q.en.explanation, topic: q.en.topic } });
  }
  console.log("seeded", MODULES.length, "modules and", Q_BANK.length, "questions");
}
main().finally(() => prisma.$disconnect());
