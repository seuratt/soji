import { z } from "zod";
import type { AppLocale } from "@/lib/app/copy";

/**
 * Interview simulator (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §6). Pure part: the question bank by kind of
 * role, the weekly allowance and the shape the AI runner must hand back. Questions are written, never a live chat.
 */
export const PER_WEEK = 3;
export const QUESTIONS = 5;
export const MAX_ANSWER = 2500;
export const LEASE_MS = 30 * 60_000;
export const MAX_ATTEMPTS = 3;

export type Role = "evaluator" | "annotator" | "linguist" | "engineer" | "expert";

/** Kind of role from the job's field slugs (job-taxonomy). */
export function roleFor(categories: string[]): Role {
  const has = (s: string) => categories.includes(s);
  if (has("data-collection-annotation")) return "annotator";
  if (has("languages-translation")) return "linguist";
  if (has("software-engineering") || has("ai-ml-data-science") || has("robotics")) return "engineer";
  if (["legal", "healthcare-medicine", "mental-health-psychology", "finance-accounting", "engineering-science", "education", "consulting-business", "defense-public-safety"].some(has)) return "expert";
  return "evaluator";
}

const BANK: Record<AppLocale, { general: string[]; role: Record<Role, string[]> }> = {
  en: {
    general: [
      "Tell us briefly about your background and why this role at {company} fits you.",
      "Describe a time you received critical feedback on your work. What did you change?",
    ],
    role: {
      evaluator: ["How do you decide between two AI answers that are both partly correct?", "A rubric is unclear about an edge case. What do you do?", "Give an example of clear written feedback you would leave on a weak answer."],
      annotator: ["How do you keep accuracy high when you label for many hours?", "The guidelines contradict an example you were given. What do you do?", "Describe your process to check your own work before you submit a batch."],
      linguist: ["How do you handle a source sentence that is ambiguous?", "How do you keep tone and terminology consistent across a long project?", "Give an example of a translation choice you had to justify."],
      engineer: ["Walk us through how you would review a piece of AI-generated code for correctness.", "Describe a bug you found that others missed. How did you find it?", "How do you explain a trade-off to someone who is not technical?"],
      expert: ["How would you check whether an AI answer in your field is accurate and safe?", "Give an example of a common mistake people make in your field and how you would spot it.", "How do you stay current in your field?"],
    },
  },
  pt: {
    general: [
      "Fala-nos brevemente do teu percurso e de porque é que esta função na {company} encaixa em ti.",
      "Descreve uma vez em que recebeste críticas ao teu trabalho. O que mudaste?",
    ],
    role: {
      evaluator: ["Como decides entre duas respostas de IA que estão ambas parcialmente certas?", "Uma rubrica não é clara sobre um caso limite. O que fazes?", "Dá um exemplo de feedback escrito claro que deixarias numa resposta fraca."],
      annotator: ["Como manténs a precisão alta quando anotas durante muitas horas?", "As diretrizes contradizem um exemplo que te deram. O que fazes?", "Descreve como verificas o teu próprio trabalho antes de entregar um lote."],
      linguist: ["Como lidas com uma frase de origem ambígua?", "Como manténs o tom e a terminologia consistentes num projeto longo?", "Dá um exemplo de uma escolha de tradução que tiveste de justificar."],
      engineer: ["Explica como revias um código gerado por IA para confirmar que está correto.", "Descreve um bug que encontraste e que outros não viram. Como o encontraste?", "Como explicas uma decisão técnica a alguém que não é técnico?"],
      expert: ["Como verificavas se uma resposta de IA na tua área está correta e é segura?", "Dá um exemplo de um erro comum na tua área e de como o detetarias.", "Como te manténs atualizado na tua área?"],
    },
  },
  es: {
    general: [
      "Cuéntanos brevemente tu trayectoria y por qué este puesto en {company} encaja contigo.",
      "Describe una vez en que recibiste críticas sobre tu trabajo. ¿Qué cambiaste?",
    ],
    role: {
      evaluator: ["¿Cómo decides entre dos respuestas de IA que son correctas solo en parte?", "Una rúbrica no es clara sobre un caso límite. ¿Qué haces?", "Da un ejemplo de feedback escrito claro que dejarías en una respuesta floja."],
      annotator: ["¿Cómo mantienes alta la precisión cuando etiquetas durante muchas horas?", "Las pautas contradicen un ejemplo que te dieron. ¿Qué haces?", "Describe cómo revisas tu propio trabajo antes de entregar un lote."],
      linguist: ["¿Cómo manejas una frase de origen ambigua?", "¿Cómo mantienes el tono y la terminología coherentes en un proyecto largo?", "Da un ejemplo de una decisión de traducción que tuviste que justificar."],
      engineer: ["Explica cómo revisarías un código generado por IA para confirmar que es correcto.", "Describe un bug que encontraste y que otros no vieron. ¿Cómo lo encontraste?", "¿Cómo explicas una decisión técnica a alguien que no es técnico?"],
      expert: ["¿Cómo comprobarías si una respuesta de IA en tu campo es correcta y segura?", "Da un ejemplo de un error común en tu campo y de cómo lo detectarías.", "¿Cómo te mantienes al día en tu campo?"],
    },
  },
};

export function questionsFor(locale: AppLocale, role: Role, company: string | null): string[] {
  const b = BANK[locale];
  const who = company?.trim() || (locale === "pt" ? "empresa" : locale === "es" ? "empresa" : "the company");
  return [...b.general.map((q) => q.replace("{company}", who)), ...b.role[role]].slice(0, QUESTIONS);
}

/** Monday 00:00 UTC of the week of `now`: the weekly allowance resets then. */
export function weekStart(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

/** What the runner returns: one item per question, in order. */
export const feedbackSchema = z.object({
  overall: z.string().min(1).max(800),
  items: z
    .array(
      z.object({
        score: z.number().int().min(1).max(5),
        strengths: z.string().max(400),
        improve: z.string().max(400),
        better: z.string().max(900),
      }),
    )
    .length(QUESTIONS),
});
export type Feedback = z.infer<typeof feedbackSchema>;
