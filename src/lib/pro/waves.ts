/**
 * SOJI Pro founder groups (spec ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12 §1/§3). Pure: no database.
 * Group 1: 50 seats at €19/€190, group 2: 50 seats at €24/€240, then the normal price €29/€290.
 * The prices hold for as long as the subscription stays active.
 */
export type Wave = { size: number; month: number; year: number };
export type Price = { month: number; year: number };

export const PRO_WAVES: Wave[] = [
  { size: 50, month: 1900, year: 19000 },
  { size: 50, month: 2400, year: 24000 },
];
export const PRO_NORMAL: Price = { month: 2900, year: 29000 };

/** Where the n-th confirmed person (1-based) lands: wave number and seat inside it, or null after every group is full. */
export function placeFor(position: number, waves: Wave[] = PRO_WAVES): { wave: number; seat: number } | null {
  if (!Number.isInteger(position) || position < 1) return null;
  let before = 0;
  for (let i = 0; i < waves.length; i++) {
    if (position <= before + waves[i].size) return { wave: i + 1, seat: position - before };
    before += waves[i].size;
  }
  return null;
}

/** What the page shows for `confirmed` people so far: the open group (or none), its seats and the price on offer now. */
export function openWave(confirmed: number, waves: Wave[] = PRO_WAVES, normal: Price = PRO_NORMAL) {
  const next = placeFor(Math.max(0, confirmed) + 1, waves);
  if (!next) return { wave: null, total: 0, taken: 0, left: 0, price: normal as Price };
  const w = waves[next.wave - 1];
  return { wave: next.wave, total: w.size, taken: next.seat - 1, left: w.size - (next.seat - 1), price: { month: w.month, year: w.year } as Price };
}

/** Price for someone already placed (their group), or the normal price. */
export function priceForWave(wave: number | null | undefined, waves: Wave[] = PRO_WAVES, normal: Price = PRO_NORMAL): Price {
  const w = wave ? waves[wave - 1] : undefined;
  return w ? { month: w.month, year: w.year } : normal;
}

/** Confirmation links last 72 hours (spec §3). */
export const TOKEN_TTL_MS = 72 * 3_600_000;
export const tokenExpired = (tokenAt: Date, now: Date) => now.getTime() - tokenAt.getTime() > TOKEN_TTL_MS;

const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return e.length <= 191 && EMAIL.test(e) ? e : null;
}

const SOURCES = new Set(["hero", "final", "pricing", "home", "job", "applied", "blog", "calculator", "cv", "newsletter", "menu", "app", "apply", "match"]);
/** Job reference from the apply popup: a SOJI slug or a Tech row slug. Anything else is dropped. */
export const cleanJobRef = (raw: unknown) => (typeof raw === "string" && /^[a-z0-9][a-z0-9:_-]{0,199}$/i.test(raw.trim()) ? raw.trim() : null);

export const cleanSource = (raw: unknown) => (typeof raw === "string" && SOURCES.has(raw) ? raw : null);
