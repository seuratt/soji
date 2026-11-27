/**
 * Platform status pilot (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §3). Closed weekly answers from SOJI Pro
 * users; results only in aggregate and only from MIN_ANSWERS answers in the week, so no single person can be singled out.
 * No free text, no names. Pure helpers; the database part lives in the action and the page.
 */
export const PULSE_PLATFORMS = ["Outlier", "Mercor", "micro1"] as const;
export type PulsePlatform = (typeof PULSE_PLATFORMS)[number];
export const TASKS = ["YES", "SOME", "NO"] as const;
export const PAID = ["YES", "LATE", "NA"] as const;
export type Tasks = (typeof TASKS)[number];
export type Paid = (typeof PAID)[number];
export const MIN_ANSWERS = 5;

/**
 * Monday of the week `now` is in, as a Date at 00:00 UTC. With `timeZone` (APP-528 QA M3) the week is the account's local
 * week, so "you can change your answers until Sunday" is the person's Sunday; without it, UTC (older callers, tests).
 */
export function pulseWeek(now: Date, timeZone?: string | null): Date {
  let y = now.getUTCFullYear();
  let m = now.getUTCMonth();
  let day = now.getUTCDate();
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      y = get("year");
      m = get("month") - 1;
      day = get("day");
    } catch {
      // Unknown time zone: UTC.
    }
  }
  const d = new Date(Date.UTC(y, m, day));
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d;
}

export type PulseSummary = { answers: number; tasks: Record<Tasks, number>; paidOnTime: number | null; paidAnswers: number } | { answers: number; hidden: true };

/** Percentages (0–100, rounded) per answer; `paidOnTime` ignores "not paid yet / n.a.". Hidden below MIN_ANSWERS. */
export function summarize(rows: { hadTasks: string; paidOnTime: string }[]): PulseSummary {
  const n = rows.length;
  if (n < MIN_ANSWERS) return { answers: n, hidden: true };
  const pct = (k: number, of: number) => (of ? Math.round((k / of) * 100) : 0);
  const tasks = Object.fromEntries(TASKS.map((t) => [t, pct(rows.filter((r) => r.hadTasks === t).length, n)])) as Record<Tasks, number>;
  const paidRows = rows.filter((r) => r.paidOnTime !== "NA");
  return { answers: n, tasks, paidOnTime: paidRows.length >= MIN_ANSWERS ? pct(paidRows.filter((r) => r.paidOnTime === "YES").length, paidRows.length) : null, paidAnswers: paidRows.length };
}

export const isPulsePlatform = (p: string): p is PulsePlatform => (PULSE_PLATFORMS as readonly string[]).includes(p);
