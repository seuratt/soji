/**
 * Grading and the exam draw. Pure functions: the right answers live on the server and are only used here.
 * Question types: single (one right option), multiple (a set of right options), order (the right order of all options).
 */
export type QType = "single" | "multiple" | "order";
export type Answer = number | number[] | null | undefined;

export function parseCorrect(raw: string, type: QType): number[] | null {
  try {
    const v = JSON.parse(raw);
    if (type === "single") return typeof v === "number" ? [v] : Array.isArray(v) && v.length === 1 && Number.isInteger(v[0]) ? [v[0]] : null;
    return Array.isArray(v) && v.length > 0 && v.every((x) => Number.isInteger(x)) ? (v as number[]) : null;
  } catch {
    return null;
  }
}

/** True only for a fully right answer: no partial credit. `optionCount` guards against out-of-range indexes. */
export function isCorrect(type: QType, correct: number[], answer: Answer, optionCount: number): boolean {
  const arr = Array.isArray(answer) ? answer : typeof answer === "number" ? [answer] : [];
  if (arr.some((x) => !Number.isInteger(x) || x < 0 || x >= optionCount)) return false;
  if (type === "single") return arr.length === 1 && arr[0] === correct[0];
  if (type === "multiple") return new Set(arr).size === arr.length && arr.length === correct.length && correct.every((c) => arr.includes(c));
  return arr.length === correct.length && arr.every((x, i) => x === correct[i]); // order: exact sequence
}

export const percent = (right: number, total: number) => (total > 0 ? Math.round((right / total) * 100) : 0);

/** A small seedable shuffle so a stored attempt can be reproduced; the default seed is random. */
export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Draws `n` question ids for an exam. Questions seen in `avoid` (an earlier attempt) are left for last, so a second attempt uses new
 * questions whenever the bank allows. Spread over topics: round-robin by `topicOf` before filling up.
 */
export function drawExam(pool: { id: string; topic: string }[], n: number, avoid: Set<string> = new Set(), rand: () => number = Math.random): string[] {
  const fresh = shuffle(pool.filter((q) => !avoid.has(q.id)), rand);
  const seen = shuffle(pool.filter((q) => avoid.has(q.id)), rand);
  const byTopic = new Map<string, string[]>();
  for (const q of fresh) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q.id]);
  const out: string[] = [];
  while (out.length < n && [...byTopic.values()].some((l) => l.length)) {
    for (const [t, l] of byTopic) {
      const id = l.shift();
      if (id) out.push(id);
      if (!l.length) byTopic.delete(t);
      if (out.length >= n) break;
    }
  }
  for (const q of seen) if (out.length < n) out.push(q.id);
  return shuffle(out, rand);
}

/** Weak topics of an attempt: topics where less than 60% were right, worst first. */
export function weakTopics(items: { topic: string; right: boolean }[]): string[] {
  const t = new Map<string, { r: number; n: number }>();
  for (const i of items) {
    if (!i.topic) continue;
    const x = t.get(i.topic) ?? { r: 0, n: 0 };
    x.n++;
    if (i.right) x.r++;
    t.set(i.topic, x);
  }
  return [...t.entries()].filter(([, x]) => x.r / x.n < 0.6).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n).map(([k]) => k);
}
