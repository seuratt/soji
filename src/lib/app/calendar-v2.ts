import { addDays, monthGrid } from "./calendar";
import type { CalItem, CalKind } from "./reminders/service";
import type { ReminderInput } from "./reminders/schema";
import type { Unit } from "./reminders/engine";

/**
 * Pure helpers of Agenda v2 (APP-532 part A). Kept out of the screen so the month maths, filters and the "undo a delete"
 * re-creation are tested without a browser.
 */
export type CalView = "month" | "week" | "list";
export type ListMode = "upcoming" | "past";

export type SeriesRowV2 = {
  id: string;
  title: string;
  notes: string | null;
  categoryId: string | null;
  startDate: string;
  time: string | null;
  unit: Unit;
  interval: number;
  byMonths: number[] | null;
  monthDay: number | null;
  endDate: string | null;
  count: number | null;
  leadDays: number;
  email: boolean;
  sourceUrl: string | null;
  templateKey: string | null;
};

export const CAL_KINDS: CalKind[] = ["reminder", "interview", "test", "followup", "payment", "workEnd", "match"];

/** Monday of the week that holds `iso`. */
export function weekStart(iso: string): string {
  return addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** The dates a view loads: the 6-week month grid around `anchor`, its Monday-to-Sunday week, or a year ahead / behind for the list. */
export function calRange(view: CalView, anchor: string, mode: ListMode, today: string): [string, string] {
  if (view === "week") {
    const start = weekStart(anchor);
    return [start, addDays(start, 6)];
  }
  if (view === "list") return mode === "upcoming" ? [today, addDays(today, 365)] : [addDays(today, -365), addDays(today, -1)];
  const grid = monthGrid(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)) - 1);
  return [grid[0]!.iso, grid[41]!.iso];
}

/** First day of the month `dir` months from `anchor` ("2026-11-27", 1 → "2026-12-01"). */
export function shiftMonth(anchor: string, dir: number): string {
  const y = Number(anchor.slice(0, 4));
  const m0 = Number(anchor.slice(5, 7)) - 1 + dir;
  const d = new Date(Date.UTC(y, m0, 1));
  return d.toISOString().slice(0, 10);
}

/** Kind + category filter ("all" passes). */
export function filterItems(items: CalItem[], kind: CalKind | "all", cat: string): CalItem[] {
  return items.filter((i) => (kind === "all" || i.kind === kind) && (cat === "all" || i.categoryId === cat));
}

/** Items per day, keeping the server's order (date, time, title). */
export function byDay(items: CalItem[]): Map<string, CalItem[]> {
  const m = new Map<string, CalItem[]>();
  for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i]);
  return m;
}

/** Same day `dir` months away, clamped to that month's length (31 jan + 1 → 28/29 feb). */
export function sameDayMonth(iso: string, dir: number): string {
  const y = Number(iso.slice(0, 4));
  const m0 = Number(iso.slice(5, 7)) - 1 + dir;
  const last = new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
  const d = new Date(Date.UTC(y, m0, Math.min(Number(iso.slice(8, 10)), last)));
  return d.toISOString().slice(0, 10);
}

/**
 * Keys on the month grid: ←/→ one day, ↑/↓ one week, Home/End start/end of the week (Monday first), PageUp/PageDown the
 * same day of the previous/next month.
 */
export function gridKey(iso: string, key: string): string | null {
  const dow = (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
  switch (key) {
    case "ArrowLeft":
      return addDays(iso, -1);
    case "ArrowRight":
      return addDays(iso, 1);
    case "ArrowUp":
      return addDays(iso, -7);
    case "ArrowDown":
      return addDays(iso, 7);
    case "Home":
      return addDays(iso, -dow);
    case "End":
      return addDays(iso, 6 - dow);
    case "PageUp":
      return sameDayMonth(iso, -1);
    case "PageDown":
      return sameDayMonth(iso, 1);
    default:
      return null;
  }
}

/** Notice lead days accepted by the form and the server (0, 1, 3 or 7); anything else becomes 0. */
export function leadOf(n: number | null | undefined): 0 | 1 | 3 | 7 {
  return n === 1 || n === 3 || n === 7 ? n : 0;
}

/**
 * A deleted series as the input that re-creates it (the "Desfazer" after deleting a reminder). The new series has a new
 * id; per-occurrence marks (done, skipped, moved) are not part of the series and are not brought back.
 */
export function seriesToInput(s: SeriesRowV2): ReminderInput {
  return {
    title: s.title,
    notes: s.notes,
    categoryId: s.categoryId,
    startDate: s.startDate,
    time: s.time,
    unit: s.unit,
    interval: s.interval,
    byMonths: s.byMonths,
    monthDay: s.monthDay,
    endDate: s.endDate,
    count: s.count,
    leadDays: leadOf(s.leadDays),
    email: s.email,
    templateKey: s.templateKey,
    sourceUrl: s.sourceUrl,
  };
}
