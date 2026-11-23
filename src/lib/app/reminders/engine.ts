/**
 * SOJI Pro reminders: recurrence and notification timing (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). Pure, no
 * database, no clock of its own. Dates are calendar days "YYYY-MM-DD"; times are "HH:MM" in the account's timezone.
 */

export type Unit = "NONE" | "DAY" | "WEEK" | "MONTH" | "YEAR";
export const UNITS: Unit[] = ["NONE", "DAY", "WEEK", "MONTH", "YEAR"];

export type Series = {
  startDate: string;
  unit: Unit;
  interval: number;
  /** Only these months (1–12); with MONTH the series runs every month and keeps these. */
  byMonths?: number[] | null;
  /** Day of month for MONTH/YEAR; -1 = last day. Defaults to the start date's day. */
  monthDay?: number | null;
  endDate?: string | null;
  count?: number | null;
};

/** Ready-made repetitions offered in the form (the poll's list); "custom" is any unit + interval. */
export const PRESETS = {
  once: { unit: "NONE", interval: 1 },
  daily: { unit: "DAY", interval: 1 },
  weekly: { unit: "WEEK", interval: 1 },
  biweekly: { unit: "WEEK", interval: 2 },
  monthly: { unit: "MONTH", interval: 1 },
  bimonthly: { unit: "MONTH", interval: 2 },
  quarterly: { unit: "MONTH", interval: 3 },
  semiannual: { unit: "MONTH", interval: 6 },
  yearly: { unit: "YEAR", interval: 1 },
} as const satisfies Record<string, { unit: Unit; interval: number }>;
export type PresetKey = keyof typeof PRESETS;

export const presetOf = (s: Pick<Series, "unit" | "interval" | "byMonths">): PresetKey | "custom" => {
  if (s.byMonths?.length) return "custom";
  const hit = (Object.keys(PRESETS) as PresetKey[]).find((k) => PRESETS[k].unit === s.unit && (s.unit === "NONE" || PRESETS[k].interval === s.interval));
  return hit ?? "custom";
};

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return { y: y!, m: m!, d: d! };
};
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && parse(s).d <= daysInMonth(parse(s).y, parse(s).m);
export const isTime = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const addDays = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function onDay(y: number, m: number, day: number) {
  const last = daysInMonth(y, m);
  return ymd(y, m, day === -1 ? last : Math.min(day, last));
}

/**
 * Every occurrence date of a series between `from` and `to` (inclusive), in order, before per-occurrence exceptions.
 * Short months clamp (31 → 30/28/29). `count` counts from the first occurrence, even ones before `from`.
 */
export function occurrenceDates(s: Series, from: string, to: string, limit = 2000): string[] {
  const out: string[] = [];
  const start = parse(s.startDate);
  const step = Math.max(1, Math.floor(s.interval || 1));
  const end = s.endDate && s.endDate < to ? s.endDate : to;
  const months = s.byMonths?.length ? new Set(s.byMonths) : null;
  const day = s.monthDay ?? start.d;
  let n = 0;
  const push = (d: string) => {
    if (d < s.startDate) return true;
    if (d > end) return false;
    n++;
    if (s.count && n > s.count) return false;
    if (d >= from) out.push(d);
    return true;
  };
  if (s.unit === "NONE") {
    push(s.startDate);
    return out;
  }
  for (let i = 0; i < limit; i++) {
    let d: string;
    if (s.unit === "DAY") d = addDays(s.startDate, i * step);
    else if (s.unit === "WEEK") d = addDays(s.startDate, i * 7 * step);
    else if (s.unit === "MONTH") {
      const k = months ? i : i * step;
      const mm = start.m - 1 + k;
      const y = start.y + Math.floor(mm / 12);
      const m = (mm % 12) + 1;
      if (months && !months.has(m)) continue;
      d = onDay(y, m, day);
    } else {
      const y = start.y + i * step;
      if (months) {
        // YEAR with several months: one occurrence in each listed month of that year.
        let more = true;
        for (const m of [...months].sort((a, b) => a - b)) if (more) more = push(onDay(y, m, day));
        if (!more) break;
        continue;
      }
      d = onDay(y, start.m, s.monthDay ?? start.d);
    }
    if (!push(d)) break;
  }
  return out;
}

export type Override = { date: string; status?: string | null; moveTo?: string | null; timeOverride?: string | null; titleOverride?: string | null };
export type Occurrence = { key: string; date: string; status: "DONE" | "SKIPPED" | null; moved: boolean; time: string | null; title: string | null };

/** Occurrences shown in a range, with "this one only" edits applied (moved, skipped, done, other time or title). */
export function occurrences(s: Series & { time?: string | null }, from: string, to: string, overrides: Override[] = []): Occurrence[] {
  const by = new Map(overrides.map((o) => [o.date, o]));
  // A moved occurrence can land inside the range from outside it: look a bit wider, then filter on the shown date.
  const wide = occurrenceDates(s, addDays(from, -62), addDays(to, 62));
  const out: Occurrence[] = [];
  for (const key of wide) {
    const o = by.get(key);
    const date = o?.moveTo ?? key;
    if (date < from || date > to) continue;
    out.push({ key, date, status: o?.status === "DONE" || o?.status === "SKIPPED" ? o.status : null, moved: !!o?.moveTo, time: o?.timeOverride ?? s.time ?? null, title: o?.titleOverride ?? null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

/** UTC instant of a wall-clock date/time in an IANA timezone (DST-safe within a minute). */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const guess = new Date(`${date}T${time}:00Z`);
  const offset = (d: Date) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!) - d.getTime();
  };
  const first = new Date(guess.getTime() - offset(guess));
  return new Date(guess.getTime() - offset(first));
}

/** All-day reminders are announced at 09:00 local time. */
export const ALL_DAY_AT = "09:00";

export type NoticeState = { leadSentAt?: Date | null; dueSentAt?: Date | null; snoozeUntil?: Date | null; status?: string | null };

/**
 * Which notice is due now for one occurrence: the early one ("in N days"), the one on the day/time, or none.
 * Never sends a notice more than 2 days late (a reminder created for yesterday stays quiet), and never for done/skipped ones.
 */
export function noticeDue(occ: { date: string; time: string | null }, leadDays: number, tz: string, now: Date, st: NoticeState = {}): "lead" | "due" | null {
  if (st.status === "DONE" || st.status === "SKIPPED") return null;
  const dueAt = zonedToUtc(occ.date, occ.time ?? ALL_DAY_AT, tz);
  const fireAt = st.snoozeUntil && st.snoozeUntil > dueAt ? st.snoozeUntil : dueAt;
  if (now >= fireAt) return !st.dueSentAt && now.getTime() - fireAt.getTime() < 2 * 86_400_000 ? "due" : null;
  if (leadDays > 0 && !st.leadSentAt && !st.snoozeUntil) {
    const leadAt = zonedToUtc(addDays(occ.date, -leadDays), occ.time ?? ALL_DAY_AT, tz);
    if (now >= leadAt) return "lead";
  }
  return null;
}

/** Today's date in a timezone. */
export const todayIn = (tz: string, now: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
