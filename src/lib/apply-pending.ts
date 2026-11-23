/** Browser-side memory of roles the visitor clicked Apply on, so we can ask later whether they applied. */
const PENDING = "soji-apply-pending";
const ANSWERED = "soji-apply-answered";
const MAX = 20;

export type Pending = { slug: string; title: string; at: number };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: no prompt later, which is fine */
  }
}

export function rememberApplyClick(slug: string, title: string) {
  const answered = read<Record<string, string>>(ANSWERED, {});
  if (answered[slug]) return;
  const list = read<Pending[]>(PENDING, []).filter((p) => p.slug !== slug);
  write(PENDING, [{ slug, title, at: Date.now() }, ...list].slice(0, MAX));
}

/** The oldest role that has waited at least `minMs` (and less than 7 days) for an answer. */
export function nextPending(minMs: number): Pending | null {
  const now = Date.now();
  const answered = read<Record<string, string>>(ANSWERED, {});
  const list = read<Pending[]>(PENDING, []).filter((p) => !answered[p.slug] && now - p.at < 7 * 86_400_000);
  write(PENDING, list);
  return list.find((p) => now - p.at >= minMs) ?? null;
}

export function recordAnswer(slug: string, answer: string) {
  const answered = read<Record<string, string>>(ANSWERED, {});
  answered[slug] = answer;
  write(ANSWERED, answered);
  write(PENDING, read<Pending[]>(PENDING, []).filter((p) => p.slug !== slug));
}
