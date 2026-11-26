/**
 * Hoje v2 · "Para fazer" (APP-521, PLANO_REDESIGN_UX_UI.md §6 Hoje). Pure rules, tested in today-tasks.test.ts.
 *
 * The page gathers the same sources as the v1 "Today" list (council 2026-11-18) and this module turns them into at most
 * 5 rows, most urgent first:
 *   1. interview or test today            → open the application
 *   2. reminders due today or overdue     → open the calendar
 *   3. follow-ups (applied, no reply)     → open the application (oldest first)
 *   4. AI preparation ready, not applied  → open the job panel (preparation section)
 *   5. log today's hours (active work)    → open Registar · Horas
 *   6. this week's picks for you arrived  → open Vagas
 *   7. setup / profile incomplete         → onboarding or profile
 * Inside a kind the order is by time (earliest first). `total` counts every task, for the greeting and "Ver todas (N)".
 */

export type TodayTaskKind = "event" | "reminder" | "followup" | "prep" | "hours" | "picks" | "setup" | "profile";

export const TASK_RANK: Record<TodayTaskKind, number> = {
  event: 0,
  reminder: 1,
  followup: 2,
  prep: 3,
  hours: 4,
  picks: 5,
  setup: 6,
  profile: 6,
};

export const TODAY_TASKS_MAX = 5;

export type TodayTask = {
  id: string;
  kind: TodayTaskKind;
  /** Sort key inside a kind: an ISO date/time or "" (no time). Earlier first. */
  at: string;
  title: string;
  meta: string;
  action: string;
  /** Where the row goes; absent for `hours` (the screen opens Registar). */
  href?: string;
};

export function sortTasks(tasks: TodayTask[]): TodayTask[] {
  return [...tasks].sort((a, b) => TASK_RANK[a.kind] - TASK_RANK[b.kind] || a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
}

/** All tasks sorted, plus the first `max` to show. */
export function pickTasks(tasks: TodayTask[], max = TODAY_TASKS_MAX): { shown: TodayTask[]; all: TodayTask[]; total: number } {
  const all = sortTasks(tasks);
  return { shown: all.slice(0, max), all, total: all.length };
}

/** Part of the day for the greeting, from the local hour (0–23): 05–11 morning, 12–19 afternoon, else evening. */
export function dayPart(hour: number): "morning" | "afternoon" | "evening" {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 20) return "afternoon";
  return "evening";
}

/** Local hour (0–23) of `now` in a time zone. */
export function localHour(now: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now);
  return Number(h) % 24;
}

/**
 * The state line under the greeting, as segments so the counts can be bold: "{day} · **4 coisas** para hoje e
 * **2 vagas novas** para ti." Only the parts with a value above 0; with none, "{day} · Está tudo em dia."
 */
export type StateCopy = {
  things: [string, string];
  jobs: [string, string];
  forToday: string;
  forYou: string;
  and: string;
  allClear: string;
};

export type Segment = { text: string; strong?: boolean };

export function stateLine(day: string, tasks: number, newJobs: number, c: StateCopy): Segment[] {
  const out: Segment[] = [{ text: `${day} · ` }];
  const plural = (n: number, [one, many]: [string, string]) => (n === 1 ? one : many).replace("{n}", String(n));
  const parts: Segment[][] = [];
  if (tasks > 0) parts.push([{ text: plural(tasks, c.things), strong: true }, { text: ` ${c.forToday}` }]);
  if (newJobs > 0) parts.push([{ text: plural(newJobs, c.jobs), strong: true }, { text: ` ${c.forYou}` }]);
  if (parts.length === 0) return [...out, { text: c.allClear }];
  parts.forEach((p, i) => {
    if (i > 0) out.push({ text: ` ${c.and} ` });
    out.push(...p);
  });
  out.push({ text: "." });
  return out;
}

/** Whole days between two YYYY-MM-DD dates (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}
