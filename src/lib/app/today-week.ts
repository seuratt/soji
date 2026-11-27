/**
 * Hoje v2 · "Esta semana" (APP-522, PLANO_REDESIGN_UX_UI.md §6 Hoje, decision R2.4). Pure rules, tested in
 * today-week.test.ts.
 *
 * The page gathers the sources (live interviews and tests, reminders, expected payments, paydays of active platforms,
 * the Monday delivery of "Vagas para ti", works that end) and this module:
 *   - turns them into events with a local date ("YYYY-MM-DD", account time zone) and an optional time ("HH:MM");
 *   - keeps today plus the days that have something, from today to today + 6, at most 5 days.
 * Texts are filled by the caller (copy in the account's locale); this module only places them.
 */
import { todayIn } from "./calendar";
import { addDays } from "./reminders/engine";
import { isLiveEvent } from "./today-tasks";

export type WeekKind = "interview" | "test" | "payment" | "picks" | "reminder" | "workEnd";

export type WeekEvent = { id: string; date: string; time: string | null; kind: WeekKind; text: string; href?: string };

export type WeekDay = { date: string; isToday: boolean; events: WeekEvent[] };

/** Days ahead the week looks at (today + 6) and how many days it shows at most (today included). */
export const WEEK_SPAN = 6;
export const WEEK_MAX_DAYS = 5;

const KIND_ORDER: Record<WeekKind, number> = { interview: 0, test: 1, picks: 2, payment: 3, reminder: 4, workEnd: 5 };

/** Today always, then the days with events (earliest first), at most `max` days; events by time (all-day last). */
export function groupWeek(events: WeekEvent[], today: string, max = WEEK_MAX_DAYS): WeekDay[] {
  return weekWindow(events, today, max).days;
}

/** `groupWeek` plus how many days with events did not fit (APP-522 QA M1: "+N dias com eventos · Agenda"). */
export function weekWindow(events: WeekEvent[], today: string, max = WEEK_MAX_DAYS): { days: WeekDay[]; hidden: number } {
  const end = addDays(today, WEEK_SPAN);
  const byDay = new Map<string, WeekEvent[]>();
  for (const e of events) {
    if (e.date < today || e.date > end) continue;
    const list = byDay.get(e.date) ?? [];
    if (!list.some((x) => x.id === e.id)) list.push(e);
    byDay.set(e.date, list);
  }
  const all = [...new Set([today, ...byDay.keys()])].sort();
  const dates = all.slice(0, max);
  const days = dates.map((date) => ({
    date,
    isToday: date === today,
    events: (byDay.get(date) ?? []).sort(
      (a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99") || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.text.localeCompare(b.text),
    ),
  }));
  return { days, hidden: all.length - dates.length };
}

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Payday text is free (the hired dialog and Plataformas). APP-522 QA I1: never invent a day. Only explicit patterns
 * count (pt, en, es); anything else, or anything with a hint that the day is relative or not a calendar day, gives
 * null and no event:
 *   weekly  · "todas as sextas", "toda a terça-feira", "todos os sábados" · "every Friday", "weekly on Friday" · "cada viernes"
 *   monthly · "dia 15 de cada mês" · "on the 15th of each month", "monthly on the 15th" · "el día 15 de cada mes"
 * Rejected: "net 30", "within 7 days", "30 dias após…", "2x/month", "dia 5 útil", "business day", ranges ("lunes a
 * viernes", "1st and 15th"), more than one weekday or day number.
 */
const REJECT = /\b(net|within|after|apos|despues|depois|util|uteis|business|habil|habiles)\b|x\s*\/|\/\s*(mes|month|mo)\b/;

const WEEKDAY: Record<string, number> = {
  domingo: 0, domingos: 0, sunday: 0, sundays: 0,
  segunda: 1, segundas: 1, monday: 1, mondays: 1, lunes: 1,
  terca: 2, tercas: 2, tuesday: 2, tuesdays: 2, martes: 2,
  quarta: 3, quartas: 3, wednesday: 3, wednesdays: 3, miercoles: 3,
  quinta: 4, quintas: 4, thursday: 4, thursdays: 4, jueves: 4,
  sexta: 5, sextas: 5, friday: 5, fridays: 5, viernes: 5,
  sabado: 6, sabados: 6, saturday: 6, saturdays: 6,
};
const WD = Object.keys(WEEKDAY).join("|");
const WEEKLY = [
  new RegExp(`^(?:todas? as?|todos os) (${WD})(?:-feiras?)?$`),
  new RegExp(`^(?:every|weekly on) (${WD})$`),
  new RegExp(`^cada (${WD})$`),
];
const MONTHLY = [
  /^dia (\d{1,2}) de cada mes$/,
  /^on the (\d{1,2})(?:st|nd|rd|th)? of (?:each|every) month$/,
  /^monthly on the (\d{1,2})(?:st|nd|rd|th)?$/,
  /^el dia (\d{1,2}) de cada mes$/,
];

const clean = (text: string) => strip(text).replace(/[.,;!]+$/, "");

/** The weekday of an explicit weekly payday ("todas as sextas", "every Friday", "cada viernes"), else null. */
export function payWeekday(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = clean(text);
  if (REJECT.test(t)) return null;
  for (const re of WEEKLY) {
    const m = t.match(re);
    if (m) return WEEKDAY[m[1]] ?? null;
  }
  return null;
}

/** The day of an explicit monthly payday ("dia 15 de cada mês", "on the 15th of each month"), else null. */
export function payMonthDay(text: string | null | undefined): number | null {
  if (!text) return null;
  const t = clean(text);
  if (REJECT.test(t)) return null;
  for (const re of MONTHLY) {
    const m = t.match(re);
    if (m) {
      const n = Number(m[1]);
      return n >= 1 && n <= 31 ? n : null;
    }
  }
  return null;
}

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * Paydays of a platform between two dates (inclusive), from its cadence and an explicit payday (`payWeekday` /
 * `payMonthDay`). Weekly → every such weekday; monthly → that day (the month's last day when shorter). Every 2 weeks,
 * per task or a payday that is not explicit → none: nothing is guessed (APP-522 QA I1).
 */
export function paydays(p: { payCadence: string | null; payDay: string | null }, from: string, to: string): string[] {
  const out: string[] = [];
  if (p.payCadence === "weekly") {
    const wd = payWeekday(p.payDay);
    if (wd == null) return out;
    for (let d = from; d <= to; d = addDays(d, 1)) if (weekdayOf(d) === wd) out.push(d);
  } else if (p.payCadence === "monthly") {
    const md = payMonthDay(p.payDay);
    if (md == null) return out;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const [y, m, day] = d.split("-").map(Number);
      if (day === Math.min(md, lastDay(y, m))) out.push(d);
    }
  }
  return out;
}

const hhmm = (d: Date, tz: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);

export type WeekInput = {
  now: Date;
  tz: string;
  apps: { id: string; title: string; company: string | null; status: string; eventAt: Date | null; eventKind: string | null }[];
  /** Calendar items already resolved to local dates (reminders, pending income, works that end). */
  items: { id: string; kind: string; date: string; time: string | null; title: string; status?: string | null; platform?: string | null; href?: string | null }[];
  /** Platforms the person works on now (active), with cadence and payday. */
  platforms: { id: string; name: string; payCadence: string | null; payDay: string | null }[];
  /** The instant of each Monday delivery of "Vagas para ti" in the window, or [] when the plan has none. */
  picks: Date[];
  c: { interview: string; test: string; payment: string; payday: string; picks: string; workEnd: string };
  href: { application: (id: string) => string; calendar: string; finance: string; jobs: string };
};

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);

/** Every event of today … today + 6 in the account's time zone (not grouped yet; see `groupWeek`). */
export function weekEvents(input: WeekInput): WeekEvent[] {
  const { now, tz, c } = input;
  const today = todayIn(tz, now);
  const end = addDays(today, WEEK_SPAN);
  const out: WeekEvent[] = [];
  // Interviews and tests: live stages only and not yet past (APP-521 QA I1).
  for (const a of input.apps) {
    if (!isLiveEvent(a, now)) continue;
    const date = todayIn(tz, a.eventAt!);
    if (date > end) continue;
    const kind: WeekKind = a.eventKind === "TEST" ? "test" : "interview";
    out.push({ id: `app:${a.id}`, date, time: hhmm(a.eventAt!, tz), kind, text: fill(kind === "test" ? c.test : c.interview, { company: a.company ?? a.title }), href: input.href.application(a.id) });
  }
  const paidOn = new Set<string>();
  for (const it of input.items) {
    if (it.date < today || it.date > end) continue;
    if (it.kind === "reminder") {
      if (it.status === "DONE" || it.status === "SKIPPED") continue;
      out.push({ id: `rem:${it.id}`, date: it.date, time: it.time, kind: "reminder", text: it.title, href: input.href.calendar });
    } else if (it.kind === "payment") {
      const platform = it.platform ?? "";
      paidOn.add(`${it.date}|${platform.toLowerCase()}`);
      out.push({ id: `pay:${it.id}`, date: it.date, time: null, kind: "payment", text: fill(c.payment, { platform }).replace(/ · $/, ""), href: input.href.finance });
    } else if (it.kind === "workEnd") {
      out.push({ id: `work:${it.id}`, date: it.date, time: null, kind: "workEnd", text: fill(c.workEnd, { title: it.title }) });
    }
  }
  // Paydays from the platform settings, unless an expected payment of that platform is already on that day.
  for (const p of input.platforms) {
    for (const date of paydays(p, today, end)) {
      if (paidOn.has(`${date}|${p.name.toLowerCase()}`)) continue;
      out.push({ id: `payday:${p.id}:${date}`, date, time: null, kind: "payment", text: fill(c.payday, { platform: p.name }), href: input.href.finance });
    }
  }
  for (const at of input.picks) {
    const date = todayIn(tz, at);
    out.push({ id: `picks:${date}`, date, time: hhmm(at, tz), kind: "picks", text: c.picks, href: input.href.jobs });
  }
  return out;
}
