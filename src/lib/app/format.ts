/**
 * One place for the App v2 formats (APP-508, PLANO_REDESIGN_UX_UI.md §4.8): dates, relative times, money and hours.
 * Locales are the App's (en/pt/es); "pt" is pt-PT. Dates use the account's time zone (default Europe/Lisbon).
 * Money reuses `formatMoney` (minor units, grouping always, U+2212 minus) so v1 and v2 never disagree.
 */
import { formatMoney, intlLocale } from "./money";

export const DEFAULT_TIME_ZONE = "Europe/Lisbon";

export type DateMode = "list" | "detail" | "full";
type Opts = { timeZone?: string | null; now?: Date };

const tz = (t?: string | null) => t || DEFAULT_TIME_ZONE;

/** Calendar parts of `d` in a time zone. */
function parts(d: Date, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** Whole calendar days from `from` to `to` in a time zone (positive = `to` is later). */
function dayDiff(from: Date, to: Date, timeZone: string) {
  const a = parts(from, timeZone), b = parts(to, timeZone);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

/** Intl adds a trailing dot to some abbreviations ("nov.", "dic."); the App never shows it. */
const noDot = (s: string) => s.replace(/\.(?=\s|$)/g, "");

/**
 * - `list`: "12 nov" ("12 nov 2025" when not the current year) · en "12 Nov"
 * - `detail`: "quinta, 12 nov" · en "Thu, 12 Nov"
 * - `full`: "quinta-feira, 26 de novembro" · en "Thursday, 26 November"
 */
export function fmtDate(date: Date | string | number, mode: DateMode, locale: string, opts: Opts = {}): string {
  const d = new Date(date);
  const timeZone = tz(opts.timeZone);
  const now = opts.now ?? new Date();
  const tag = locale === "en" ? "en-GB" : intlLocale(locale);
  const p = parts(d, timeZone);
  const sameYear = p.y === parts(now, timeZone).y;
  // Built from pieces: ICU's pt-PT "day + short month" is "12/11", not "12 nov".
  const month = (style: "short" | "long") => noDot(new Intl.DateTimeFormat(tag, { timeZone, month: style }).format(d));
  const weekday = new Intl.DateTimeFormat(tag, { timeZone, weekday: "long" }).format(d);
  const year = sameYear ? "" : ` ${p.y}`;
  if (mode === "full") {
    const of = locale === "en" ? " " : " de ";
    return `${weekday}, ${p.d}${of}${month("long")}${sameYear ? "" : `${of}${p.y}`}`;
  }
  const dm = `${p.d} ${month("short")}${year}`;
  if (mode === "list") return dm;
  const short = locale === "pt" ? weekday.replace(/-feira$/, "") : noDot(new Intl.DateTimeFormat(tag, { timeZone, weekday: "short" }).format(d));
  return `${short}, ${dm}`;
}

const REL: Record<string, { now: string; minutes: string; hours: string; yesterday: string; days: string; inMinutes: string; inHours: string; tomorrow: string; inDays: string }> = {
  en: { now: "now", minutes: "{n} min ago", hours: "{n} h ago", yesterday: "yesterday", days: "{n} days ago", inMinutes: "in {n} min", inHours: "in {n} h", tomorrow: "tomorrow", inDays: "in {n} days" },
  pt: { now: "agora", minutes: "há {n} min", hours: "há {n} h", yesterday: "ontem", days: "há {n} dias", inMinutes: "daqui a {n} min", inHours: "daqui a {n} h", tomorrow: "amanhã", inDays: "daqui a {n} dias" },
  es: { now: "ahora", minutes: "hace {n} min", hours: "hace {n} h", yesterday: "ayer", days: "hace {n} días", inMinutes: "en {n} min", inHours: "en {n} h", tomorrow: "mañana", inDays: "en {n} días" },
};

/**
 * Relative time up to 7 days, then `fmtDate(list)`.
 * Past: < 1 min "agora", < 1 h "há 5 min", < 24 h "há 5 h", 1 calendar day "ontem", < 7 days "há 2 dias".
 * Future mirrors it: "daqui a 5 h", "amanhã", "daqui a 2 dias".
 */
export function fmtRelative(date: Date | string | number, locale: string, opts: Opts = {}): string {
  const d = new Date(date);
  const now = opts.now ?? new Date();
  const timeZone = tz(opts.timeZone);
  const w = REL[locale] ?? REL.en;
  const t = (s: string, n: number) => s.replace("{n}", String(n));
  const diffMs = d.getTime() - now.getTime();
  const past = diffMs <= 0;
  const mins = Math.floor(Math.abs(diffMs) / 60_000);
  if (mins < 1) return w.now;
  if (mins < 60) return t(past ? w.minutes : w.inMinutes, mins);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t(past ? w.hours : w.inHours, hours);
  const days = Math.abs(dayDiff(now, d, timeZone));
  if (days <= 1) return past ? w.yesterday : w.tomorrow;
  if (days < 7) return t(past ? w.days : w.inDays, days);
  return fmtDate(d, "list", locale, { timeZone, now });
}

/** Money in minor units (cents): "1 592,67 €"; with `sign`, "+89,87 €" / "−10,00 €". Same rules as `formatMoney`. */
export function fmtMoney(cents: number, currency: string, locale: string, opts: { sign?: boolean } = {}): string {
  return formatMoney(cents, currency, locale, opts);
}

/** Hours from minutes: "3,5 h" (pt/es), "3.5 h" (en); whole hours without decimals; at most one decimal. */
export function fmtHours(minutes: number, locale: string): string {
  const h = Math.round((minutes / 60) * 10) / 10;
  const n = new Intl.NumberFormat(intlLocale(locale === "en" ? "en-GB" : locale), { maximumFractionDigits: 1, minimumFractionDigits: 0 }).format(h);
  return `${n} h`;
}

/** Clock time in the account's time zone, 24 h: "15:00" (pt/es), "15:00" (en-GB). APP-519 (next interview or test). */
export function fmtTime(date: Date | string | number, locale: string, opts: Pick<Opts, "timeZone"> = {}): string {
  const tag = locale === "en" ? "en-GB" : intlLocale(locale);
  return new Intl.DateTimeFormat(tag, { timeZone: tz(opts.timeZone), hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(date));
}
