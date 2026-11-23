/**
 * Finance maths for the SOJI App (spec §11, APP-221…224). Pure functions on entries already converted to the base currency
 * (fx frozen when each entry was saved). No taxes, no advice: income − expenses only.
 */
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

/** Real hourly rate per platform (income with hours only), in base cents per hour, best first. */
export function hourlyByPlatform(entries: Entry[]) {
  const m = new Map<string, { cents: number; hours: number }>();
  for (const e of entries) {
    if (e.kind !== "INCOME" || !e.hours || e.hours <= 0) continue;
    const key = e.platform || "—";
    const r = m.get(key) ?? { cents: 0, hours: 0 };
    r.cents += base(e);
    r.hours += e.hours;
    m.set(key, r);
  }
  return [...m.entries()].map(([platform, r]) => ({ platform, perHourCents: Math.round(r.cents / r.hours), hours: r.hours })).sort((a, b) => b.perHourCents - a.perHourCents);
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
