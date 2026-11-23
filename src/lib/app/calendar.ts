/** Pure calendar helpers for MiniCalendar (APP-023). Dates are plain "YYYY-MM-DD" strings in the account's own day. */

export type Day = { iso: string; day: number; inMonth: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`;

/**
 * The 6×7 grid shown for a month, weeks starting on Monday (Portugal/Spain/most of the EU), or Sunday when `weekStart` is 0.
 * Always 42 cells so the card never changes height between months.
 */
export function monthGrid(year: number, month0: number, weekStart: 0 | 1 = 1): Day[] {
  const first = new Date(Date.UTC(year, month0, 1));
  const lead = (first.getUTCDay() - weekStart + 7) % 7;
  const start = Date.UTC(year, month0, 1 - lead);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start + i * 86_400_000);
    return { iso: isoDay(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), day: d.getUTCDate(), inMonth: d.getUTCMonth() === month0 };
  });
}

/** Moves a "YYYY-MM-DD" by whole days (keyboard arrows). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d! + days));
  return isoDay(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}

/** Today in a given IANA time zone, as "YYYY-MM-DD". */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
