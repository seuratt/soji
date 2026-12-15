/**
 * Avi fase 3 · each application as a lesson (docs/AVI_FASE3_LICAO.md). Pure. Pedro's poll 15/12: wrap the existing apply
 * flow (no rewrite), the quality combo is VISUAL ONLY (XP and league rules unchanged), and the end shows the ceremony
 * first, then the existing 4 quick questions.
 */

/** The lesson's 5 steps. The apply dialog covers 1–3; "send" is opening the listing; "confirm" is "Sim, candidatei-me". */
export const LESSON_STEPS = ["cv", "prepare", "review", "send", "confirm"] as const;
export type LessonStep = (typeof LESSON_STEPS)[number];

/** Step of the lesson shown by the apply dialog's own step (choose → 1, progress → 2, review → 3). */
export function lessonStepOf(shown: "choose" | "progress" | "review"): LessonStep {
  return shown === "choose" ? "cv" : shown === "progress" ? "prepare" : "review";
}
export const lessonIndex = (s: LessonStep) => LESSON_STEPS.indexOf(s) + 1;

/** The quality combo of one application: what was done "properly", in the order it happens. */
export const COMBO_KEYS = ["cv", "prepared", "opened", "confirmed"] as const;
export type ComboKey = (typeof COMBO_KEYS)[number];
export type LessonFacts = {
  /** A CV was linked when applying (a saved version or the imported file). */
  cv: boolean;
  /** A tailored CV or a message was prepared for this job (JobPrep READY). */
  prepared: boolean;
  /** The listing (or the e-mail) was opened from the SOJI apply flow. */
  opened: boolean;
  /** The person confirmed "Sim, candidatei-me" (a quality "apply" row in the game ledger), or marked it applied by hand. */
  confirmed: boolean;
};
export function comboOf(f: LessonFacts): { count: number; items: { key: ComboKey; done: boolean }[] } {
  const items = COMBO_KEYS.map((key) => ({ key, done: f[key] }));
  return { count: items.filter((i) => i.done).length, items };
}

/** Avi's tone for the ceremony by combo: "top" (all 4), "good" (2–3), "start" (0–1, a kind tip for next time). */
export const comboTone = (count: number): "top" | "good" | "start" => (count >= COMBO_KEYS.length ? "top" : count >= 2 ? "good" : "start");

/**
 * Where this application puts the person on the path: the first 5 applications are path steps ("Candidatura 2 de 5");
 * after that, the weekly goal ("3/5 esta semana").
 */
export function pathPlace(appliedCount: number, week: { done: number; goal: number } | null): { kind: "first"; n: number } | { kind: "week"; done: number; goal: number } | null {
  if (appliedCount >= 1 && appliedCount <= 5) return { kind: "first", n: appliedCount };
  if (week) return { kind: "week", done: week.done, goal: week.goal };
  return null;
}
