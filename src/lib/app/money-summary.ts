/**
 * Dinheiro › Resumo (APP-526, PLANO_REDESIGN_UX_UI.md §6 Dinheiro). Pure: builds the summary of one month from entries
 * already converted to the account's base currency (fx frozen at save), the month's hour log and the goal.
 *
 * - One main number: PAID income of the month, in the base currency.
 * - Hours and "€/h real" use the APP-524 rule (`realHourly`) over the whole month: logged sessions when there are any,
 *   otherwise the hours typed on paid entries; never both. A paid entry without a base value makes the rate unknown.
 * - Goal: pace in calm words, per remaining working day (Mon–Fri, today included) in the account's time zone.
 * - Chart: the last 12 months, only months with paid income, plus the current month; fewer than 2 → no chart.
 */
import { monthly, totals, type Entry } from "./finance";
import { realHourly, type HourlySession } from "./money";

export type SummaryGoal = { targetCents: number; currency: string } | null;

export type MoneySummary = {
  month: string;
  base: string;
  paidCents: number;
  pendingCents: number;
  /** Minutes behind the hours figure (sessions, or typed hours when the month has no sessions). */
  minutes: number;
  /** Overall real €/h of the month; null → "—". */
  perHourCents: number | null;
  perHourReason: "missing_fx" | "too_few_minutes" | "nothing_paid" | null;
  goal: null | { targetCents: number; pct: number; state: "done" | "behind"; leftCents: number; workdaysLeft: number; perWorkdayCents: number | null };
  /** Bars, oldest first. Empty when fewer than 2 months have paid income. */
  bars: { month: string; paidCents: number; current: boolean }[];
  /** Number of months (in the last 12) with paid income. */
  monthsWithData: number;
  /** Paid income entries of the month without a base-currency value (not in the main number, APP-526 QA I2). */
  paidMissingFx: number;
  /** A goal exists for the month but in another base currency (QA M1): its currency, else null. */
  goalOtherCurrency: string | null;
};

/** Size step of the main money figure by its length (QA M4): long values scale down so they fit at 390 px. */
export function moneyFigureSize(text: string): "l" | "m" | "s" {
  const n = [...text].length;
  return n <= 12 ? "l" : n <= 16 ? "m" : "s";
}

const ALL = "__month__";

/** Working days (Mon–Fri) from `today` (inclusive) to the end of `month`. 0 when the month is over. */
export function workdaysLeft(month: string, today: string): number {
  if (today.slice(0, 7) > month) return 0;
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const start = today.slice(0, 7) === month ? Number(today.slice(8, 10)) : 1;
  let n = 0;
  for (let d = start; d <= last; d++) {
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

const shiftMonth = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

export function buildMoneySummary(input: {
  month: string;
  today: string;
  base: string;
  /** Entries of the last 12 months (at least), base cents already null when saved in another base currency. */
  entries: Entry[];
  /** Hour log of `month`. */
  sessions: HourlySession[];
  goal: SummaryGoal;
}): MoneySummary {
  const { month, today, base } = input;
  const inMonth = input.entries.filter((e) => e.date.startsWith(month));
  const t = totals(inMonth);

  const overall = realHourly({
    payments: inMonth.filter((e) => e.kind === "INCOME").map((e) => ({ platform: ALL, status: e.status, baseCents: e.amountBaseCents, hours: e.hours })),
    sessions: input.sessions.map((s) => ({ platform: ALL, minutes: s.minutes })),
  }).get(ALL);
  // No paid income: still show the hours logged (sessions), "€/h" stays "—".
  const sessionMinutes = input.sessions.reduce((a, s) => a + (s.minutes > 0 ? s.minutes : 0), 0);
  const minutes = overall ? overall.minutes : sessionMinutes;

  // A goal saved in another base currency is not comparable: ignore it (same rule as the capture's goal progress).
  const g = input.goal && input.goal.currency === base && input.goal.targetCents > 0 ? input.goal : null;
  let goal: MoneySummary["goal"] = null;
  if (g) {
    const leftCents = Math.max(0, g.targetCents - t.paid);
    const wd = workdaysLeft(month, today);
    goal = {
      targetCents: g.targetCents,
      pct: Math.round((t.paid / g.targetCents) * 100),
      state: leftCents === 0 ? "done" : "behind",
      leftCents,
      workdaysLeft: wd,
      perWorkdayCents: leftCents > 0 && wd > 0 ? Math.ceil(leftCents / wd) : null,
    };
  }

  const series = monthly(input.entries, shiftMonth(month, -11), month);
  const withData = series.filter((s) => s.paid > 0);
  const bars =
    withData.length >= 2
      ? series.filter((s) => s.paid > 0 || s.month === month).map((s) => ({ month: s.month, paidCents: s.paid, current: s.month === month }))
      : [];

  return {
    month,
    base,
    paidCents: t.paid,
    pendingCents: t.pending,
    minutes,
    perHourCents: overall?.perHourCents ?? null,
    perHourReason: overall ? overall.reason : t.paid > 0 ? "too_few_minutes" : "nothing_paid",
    goal,
    bars,
    monthsWithData: withData.length,
    paidMissingFx: inMonth.filter((e) => e.kind === "INCOME" && e.status === "PAID" && e.amountBaseCents == null).length,
    goalOtherCurrency: input.goal && input.goal.targetCents > 0 && input.goal.currency !== base ? input.goal.currency : null,
  };
}
