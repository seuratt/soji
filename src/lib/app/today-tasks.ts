/**
 * Hoje v2 · the tasks behind the next-step block (APP-521; distill 2026-12-13: the "Para fazer" list left, the most
 * urgent real task becomes Hoje's one primary action). Pure rules, tested in today-tasks.test.ts.
 *
 * The page gathers the same sources as the v1 "Today" list (council 2026-11-18) and this module turns them into at most
 * 5 rows, most urgent first:
 *   1. interview or test today            → open the application
 *   2. reminders due today or overdue     → open the calendar
 *   3. follow-ups (applied, no reply)     → open the application (oldest first)
 *   3b. still want to apply? (APP-552)    → open the job panel; Candidatei-me / Já não quero in the row's ⋯ (same rank as 4)
 *   4. AI preparation ready, not applied  → open the job panel (preparation section)
 *   5. log today's hours (active work)    → open Registar · Horas
 *   6. this week's picks for you arrived  → open Vagas
 *   7. setup / profile incomplete         → onboarding or profile
 * Inside a kind the order is by time (earliest first). `total` counts every task, for the greeting and "Ver todas (N)".
 */

export type TodayTaskKind = "event" | "reminder" | "followup" | "applyLater" | "prep" | "hours" | "picks" | "save" | "cvcheck" | "setup" | "profile";

export const TASK_RANK: Record<TodayTaskKind, number> = {
  event: 0,
  reminder: 1,
  followup: 2,
  // APP-552 · "Ainda te queres candidatar a …?" (2 days after "Ainda não" to "Já te candidataste?").
  applyLater: 3,
  prep: 3,
  hours: 4,
  picks: 5,
  // APP-523 · free plan: save the roles you like, then the free CV check.
  save: 5,
  cvcheck: 5,
  setup: 6,
  profile: 6,
};

export const TODAY_TASKS_MAX = 5;

/**
 * Distill 2026-12-13 (Pedro): Hoje shows ONE next step. Only real, dated or owed work can be that step; the nudges
 * (picks, save, CV check, set-up / profile rows) never are.
 */
export const URGENT_KINDS = ["event", "reminder", "followup", "applyLater", "prep", "hours"] as const satisfies readonly TodayTaskKind[];
export type UrgentKind = (typeof URGENT_KINDS)[number];

/** The most urgent real task (tasks already sorted by `pickTasks`), or null. */
export function pickUrgent<T extends Pick<TodayTask, "kind">>(sorted: readonly T[]): (T & { kind: UrgentKind }) | null {
  return (sorted.find((x) => (URGENT_KINDS as readonly string[]).includes(x.kind)) as (T & { kind: UrgentKind }) | undefined) ?? null;
}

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
  /** APP-552 · `applyLater` rows: the application, for the row's "Candidatei-me" / "Já não quero" (undoable). */
  applyLater?: { appId: string; applied: string; drop: string; appliedToast: string; dropToast: string; undone: string; error: string };
  /** APP-554 · `followup` rows while the game is visible: "Fiz follow-up" (a quality action, undoable). */
  followup?: { appId: string; action: string; done: string; undone: string; error: string; notDue: string };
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

/** Stages where a booked interview or test still matters (the same filter as the "Entrevistas e testes" count). */
export const EVENT_STAGES = ["TEST", "INTERVIEW"] as const;
/** An interview in progress still shows ("agora") for this long after its start. APP-521 QA M1. */
export const EVENT_GRACE_MS = 30 * 60_000;

/**
 * APP-521 QA I1/M1: an event counts only on a live stage (Teste/Entrevista; a rejected or withdrawn application with a
 * date never does) and only while it has not passed (with 30 min of grace, so an interview in progress shows "agora").
 */
export function isLiveEvent(a: { status: string; eventAt: Date | null }, now: Date): boolean {
  return a.eventAt != null && (EVENT_STAGES as readonly string[]).includes(a.status) && a.eventAt.getTime() >= now.getTime() - EVENT_GRACE_MS;
}

/** The next live event (earliest first), or null. */
export function nextLiveEvent<T extends { status: string; eventAt: Date | null }>(apps: T[], now: Date): T | null {
  return apps.filter((a) => isLiveEvent(a, now)).sort((a, b) => a.eventAt!.getTime() - b.eventAt!.getTime())[0] ?? null;
}

/** true while the event is under way (started, inside the grace). */
export function eventInProgress(eventAt: Date, now: Date): boolean {
  return eventAt.getTime() <= now.getTime();
}
