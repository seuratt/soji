/**
 * Finance maths for the SOJI App (spec §11, APP-221…224). Pure functions on entries already converted to the base currency
 * (fx frozen when each entry was saved). No taxes, no advice: income − expenses only.
 */
import { hourlyPlatform, realHourly, type HourlySession } from "./money";

export type Entry = {
  kind: "INCOME" | "EXPENSE";
  date: string; // YYYY-MM-DD
  platform: string | null;
  amountCents: number;
  currency: string;
  amountBaseCents: number | null;
  hours: number | null;
  status: "PAID" | "PENDING";
};

const base = (e: Entry) => e.amountBaseCents ?? 0;
export const monthOf = (date: string) => date.slice(0, 7);

/** Totals for a set of entries: paid and pending income, expenses, net (paid income − expenses), all in base cents. */
export function totals(entries: Entry[]) {
  let paid = 0;
  let pending = 0;
  let expenses = 0;
  for (const e of entries) {
    if (e.kind === "EXPENSE") expenses += base(e);
    else if (e.status === "PAID") paid += base(e);
    else pending += base(e);
  }
  return { paid, pending, expenses, net: paid - expenses };
}

/** Income per original currency (the "balance" tiles), paid + pending, in that currency's cents. */
export function byCurrency(entries: Entry[]) {
  const m = new Map<string, { cents: number; platforms: Set<string> }>();
  for (const e of entries) {
    if (e.kind !== "INCOME") continue;
    const row = m.get(e.currency) ?? { cents: 0, platforms: new Set<string>() };
    row.cents += e.amountCents;
    if (e.platform) row.platforms.add(e.platform);
    m.set(e.currency, row);
  }
  return [...m.entries()].map(([currency, r]) => ({ currency, cents: r.cents, platforms: r.platforms.size })).sort((a, b) => b.cents - a.cents);
}

/**
 * Real hourly rate per platform for the month view (APP-524): the shared `realHourly` rule — paid income only ÷ logged hours of
 * the same period, ≥ 30 min, best first. `sessions` are the hour-log rows of the same period; `workCompany` maps a linked work
 * to its company so an entry written against a work counts for that platform.
 */
export function hourlyByPlatform(entries: (Entry & { workId?: string | null })[], sessions: HourlySession[] = [], workCompany: Map<string, string> = new Map()) {
  const payments = entries
    .filter((e) => e.kind === "INCOME")
    .map((e) => ({ platform: hourlyPlatform(e, workCompany), status: e.status, baseCents: e.amountBaseCents, hours: e.hours }));
  return [...realHourly({ payments, sessions }).values()]
    // A missing exchange rate shows the platform with "—" (and a tooltip) rather than hiding it or showing a lower number.
    .filter((r) => r.perHourCents != null || r.reason === "missing_fx")
    .map((r) => ({ platform: r.platform, perHourCents: r.perHourCents, reason: r.reason, hours: Math.round((r.minutes / 60) * 100) / 100 }))
    .sort((a, b) => (b.perHourCents ?? -1) - (a.perHourCents ?? -1));
}

/** Month-by-month paid income, expenses and net for the report chart (oldest first), between two YYYY-MM months inclusive. */
export function monthly(entries: Entry[], from: string, to: string) {
  const months: string[] = [];
  let [y, m] = from.split("-").map(Number) as [number, number];
  const [ty, tm] = to.split("-").map(Number) as [number, number];
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (months.length > 60) break;
  }
  return months.map((month) => ({ month, ...totals(entries.filter((e) => monthOf(e.date) === month)) }));
}

/**
 * Where the month is heading at the current pace: paid income so far scaled to the whole month (spec §11 "ao teu ritmo").
 * Day 0 or a future month → the paid amount as is.
 */
export function projection(paidCents: number, month: string, today: string) {
  if (monthOf(today) !== month) return paidCents;
  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const day = Number(today.slice(8, 10));
  return day > 0 ? Math.round((paidCents / day) * days) : paidCents;
}

/**
 * Goal pace in calm words (council 2026-11-18, Sutherland): on track, or what is left per remaining day. Never a red alarm.
 * `done` when the goal is already met; `onTrack` when the projection reaches it; otherwise `behind` with the daily amount needed.
 */
export function goalPace(paidCents: number, goalCents: number, month: string, today: string): { state: "done" | "onTrack" | "behind"; projectionCents: number; leftCents: number; daysLeft: number; perDayCents: number } {
  const projectionCents = projection(paidCents, month, today);
  const leftCents = Math.max(0, goalCents - paidCents);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const daysLeft = monthOf(today) === month ? Math.max(1, days - Number(today.slice(8, 10)) + 1) : monthOf(today) < month ? days : 1;
  const state = leftCents === 0 ? "done" : projectionCents >= goalCents ? "onTrack" : "behind";
  return { state, projectionCents, leftCents, daysLeft, perDayCents: Math.ceil(leftCents / daysLeft) };
}
