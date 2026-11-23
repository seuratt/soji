import type { DraftQuestion, L } from "./types";

type T = [prompt: string, options: string[], explanation: string, topic: string];

/** Compact builder: q(module, type, correct, { en, pt, es }). Option count and order are the same in every language. */
export function q(module: string | null, type: DraftQuestion["type"], correct: number[], t: Record<L, T>): DraftQuestion {
  const conv = (x: T) => ({ prompt: x[0], options: x[1], explanation: x[2], topic: x[3] });
  const n = t.en[1].length;
  if (t.pt[1].length !== n || t.es[1].length !== n) throw new Error(`option count differs: ${t.en[0]}`);
  return { module, type, correct, t: { en: conv(t.en), pt: conv(t.pt), es: conv(t.es) } };
}
