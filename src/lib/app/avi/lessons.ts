/**
 * Avi fase 4 · micro-lesson rules (pure; docs/AVI_FASE4_MICROLICOES.md). Duolingo-style player: one exercise per screen, a
 * wrong answer comes back once at the end (so every lesson ends on a success), accuracy counts first tries only.
 */
import { MICRO_LESSONS } from "./lessons-content";

/** XP is decided by the game engine (XP_RULES.lesson, 1 a day); this is only the player's state. */
export type PlayerState = { queue: number[]; pos: number; firstTry: Record<number, boolean>; retried: number[] };

export function startPlayer(count: number): PlayerState {
  return { queue: Array.from({ length: count }, (_, i) => i), pos: 0, firstTry: {}, retried: [] };
}

/** Records the answer to the exercise at `pos`. A first wrong answer re-queues that exercise once, at the end. */
export function answer(s: PlayerState, right: boolean): PlayerState {
  const ex = s.queue[s.pos];
  if (ex === undefined) return s;
  const first = !(ex in s.firstTry);
  const firstTry = first ? { ...s.firstTry, [ex]: right } : s.firstTry;
  const again = !right && !s.retried.includes(ex);
  return { queue: again ? [...s.queue, ex] : s.queue, pos: s.pos, firstTry, retried: again ? [...s.retried, ex] : s.retried };
}

export const advance = (s: PlayerState): PlayerState => ({ ...s, pos: s.pos + 1 });
export const finished = (s: PlayerState) => s.pos >= s.queue.length;
/** Share of exercises right at the first try, 0–100. */
export function accuracy(s: PlayerState): number {
  const v = Object.values(s.firstTry);
  return v.length ? Math.round((v.filter(Boolean).length / v.length) * 100) : 0;
}

/** Deterministic shuffle (seeded) that never returns the right order for 2+ items. */
export function shuffleOrder(n: number, seed: number): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  let x = (seed >>> 0) || 1;
  for (let i = n - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (n > 1 && out.every((v, i) => v === i)) out.push(out.shift() as number);
  return out;
}

/** Tapped order is right when the picked item indexes are 0..n-1 in sequence. */
export const orderRight = (picked: number[], n: number) => picked.length === n && picked.every((v, i) => v === i);

/** "Lição do dia" once every lesson is done: one review per day, the same for everyone on that day. */
export function dailyReview(day: string): string {
  const n = Number(day.replaceAll("-", "")) || 0;
  return MICRO_LESSONS[n % MICRO_LESSONS.length].id;
}
