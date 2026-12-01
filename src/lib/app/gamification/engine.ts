/**
 * APP-554 · gamification engine (pure). Ticket round 2 "estilo Duolingo, sem culpa":
 * - a small DAILY streak (one 2–5 minute task: see 3 roles, save 1, improve the CV, answer a follow-up, log a status);
 * - a WEEKLY goal of quality actions (confirmed application, application with a CV linked, follow-up, interview prep,
 *   logged rejection; an interview or an offer counts too). Bulk applications without a CV never count;
 * - streak FREEZES earned by meeting the weekly goal (max 2 held); "Estou de pausa" freezes everything;
 * - XP for quality only (high) plus a little for seeing or saving roles, with a daily cap on low-value XP (anti-farm);
 * - 3 daily missions + a chest; a "full week" may grant 1 extra AI preparation (behind its own switch).
 *
 * XP is never stored as a number: it is derived from real events every time (application history, the ledger of
 * views and follow-ups, CV edits), so the same event can never count twice and an undo (which deletes the history
 * event or the ledger row) removes its XP. Days are YYYY-MM-DD in the account's time zone; a week is its Monday.
 */

export type Day = string;

const DAY_MS = 86_400_000;
const parse = (d: Day) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
const fmt = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);
export const isDay = (v: unknown): v is Day => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
export const addDays = (d: Day, n: number): Day => fmt(parse(d) + n * DAY_MS);
export const daysBetween = (a: Day, b: Day) => Math.round((parse(b) - parse(a)) / DAY_MS);
/** Monday of the week of `d`. */
export function weekOf(d: Day): Day {
  const ms = parse(d);
  const back = (new Date(ms).getUTCDay() + 6) % 7;
  return fmt(ms - back * DAY_MS);
}
/** The calendar day of an instant in a time zone (invalid zone → UTC). */
export function dayIn(timeZone: string, at: Date): Day {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}
/** The local hour (0–23) of an instant in a time zone. */
export function hourIn(timeZone: string, at: Date): number {
  try {
    const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(at));
    return Number.isFinite(h) ? h % 24 : at.getUTCHours();
  } catch {
    return at.getUTCHours();
  }
}

// ── XP ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Kinds of action. `quality` ones count for the weekly goal and give high XP; `low` ones give a little XP, capped per
 * day; `apply_bulk` (an application with no CV linked and never confirmed) gives nothing and never counts for the goal,
 * but it is still a status logged for the daily streak.
 */
export type ActionKind =
  | "apply_cv"
  | "apply_confirmed"
  | "followup"
  | "interview"
  | "interview_prep"
  | "rejection"
  | "offer"
  | "apply_bulk"
  | "view"
  | "save"
  | "cv"
  | "status";

export const XP_RULES: Record<ActionKind, { xp: number; tier: "quality" | "low" | "none" }> = {
  apply_cv: { xp: 30, tier: "quality" },
  apply_confirmed: { xp: 20, tier: "quality" },
  followup: { xp: 25, tier: "quality" },
  interview: { xp: 40, tier: "quality" },
  interview_prep: { xp: 25, tier: "quality" },
  rejection: { xp: 20, tier: "quality" },
  offer: { xp: 50, tier: "quality" },
  apply_bulk: { xp: 0, tier: "none" },
  view: { xp: 2, tier: "low" },
  save: { xp: 5, tier: "low" },
  cv: { xp: 5, tier: "low" },
  status: { xp: 2, tier: "low" },
};
/** Most low-value XP per day (seeing, saving, CV edits, status changes): farming views or saves stops here. */
export const LOW_XP_DAILY_CAP = 20;
export const isQuality = (k: ActionKind) => XP_RULES[k].tier === "quality";

export type GameAction = { kind: ActionKind; ref: string; day: Day };

/** Facts the loader reads from the database (already in the account's time zone). */
export type GameFacts = {
  apps: { id: string; cvLinked: boolean; confirmed: boolean }[];
  /** Application history (ProApplicationEvent), any order. `from` null = the row was created with that stage. */
  events: { id: string; applicationId: string; from: string | null; to: string; day: Day; at?: number }[];
  /** Ledger rows for actions with no other trace. */
  views: { ref: string; day: Day }[];
  followups: { ref: string; day: Day }[];
  /** Days a CV version was created or edited. */
  cvDays: Day[];
  /** Interview simulations finished. */
  interviewPreps: { id: string; day: Day }[];
};

const INTERVIEW_STAGES = new Set(["INTERVIEW", "TEST"]);

/**
 * Every action, once. Per application: its first move to Candidatada (with a CV → apply_cv; confirmed in the
 * "Já te candidataste?" flow → apply_confirmed; otherwise apply_bulk), its first interview or test, its first offer, its
 * first rejection; a role saved (created as Guardada) is a save; any other move is a status logged.
 */
export function deriveActions(f: GameFacts): GameAction[] {
  const apps = new Map(f.apps.map((a) => [a.id, a]));
  const out: GameAction[] = [];
  const seen = new Set<string>();
  const push = (a: GameAction) => {
    const k = `${a.kind}:${a.ref}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(a);
  };
  const events = [...f.events].sort((a, b) => a.day.localeCompare(b.day) || (a.at ?? 0) - (b.at ?? 0) || a.id.localeCompare(b.id));
  for (const e of events) {
    const app = apps.get(e.applicationId);
    if (!app) continue;
    if (e.to === "APPLIED") {
      const kind: ActionKind = app.cvLinked ? "apply_cv" : app.confirmed ? "apply_confirmed" : "apply_bulk";
      // One application action per application, whatever its kind (moving back and forth never adds XP).
      if (!seen.has(`apply:${app.id}`)) {
        seen.add(`apply:${app.id}`);
        push({ kind, ref: app.id, day: e.day });
        continue;
      }
    } else if (INTERVIEW_STAGES.has(e.to)) {
      if (!seen.has(`interview:${app.id}`)) {
        push({ kind: "interview", ref: app.id, day: e.day });
        continue;
      }
    } else if (e.to === "OFFER") {
      if (!seen.has(`offer:${app.id}`)) {
        push({ kind: "offer", ref: app.id, day: e.day });
        continue;
      }
    } else if (e.to === "REJECTED") {
      if (!seen.has(`rejection:${app.id}`)) {
        push({ kind: "rejection", ref: app.id, day: e.day });
        continue;
      }
    } else if (e.to === "SAVED" && e.from == null) {
      push({ kind: "save", ref: app.id, day: e.day });
      continue;
    }
    if (e.from != null) push({ kind: "status", ref: e.id, day: e.day });
  }
  for (const v of f.views) push({ kind: "view", ref: v.ref, day: v.day });
  for (const x of f.followups) push({ kind: "followup", ref: x.ref, day: x.day });
  for (const d of new Set(f.cvDays)) push({ kind: "cv", ref: d, day: d });
  for (const p of f.interviewPreps) push({ kind: "interview_prep", ref: p.id, day: p.day });
  return out;
}

/** XP of a list of actions: quality XP in full, low-value XP capped per day. */
export function totalXp(actions: GameAction[]): number {
  let quality = 0;
  const low = new Map<Day, number>();
  for (const a of actions) {
    const r = XP_RULES[a.kind];
    if (r.tier === "quality") quality += r.xp;
    else if (r.tier === "low") low.set(a.day, (low.get(a.day) ?? 0) + r.xp);
  }
  let capped = 0;
  for (const v of low.values()) capped += Math.min(LOW_XP_DAILY_CAP, v);
  return quality + capped;
}

/** XP earned on one day (same rules). */
export const dayXp = (actions: GameAction[], day: Day) => totalXp(actions.filter((a) => a.day === day));

/** Level thresholds: 0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, then +800 per level. */
export function levelStart(level: number): number {
  const fixed = [0, 0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];
  if (level <= 1) return 0;
  if (level < fixed.length) return fixed[level]!;
  return 3200 + (level - 10) * 800;
}
export function levelOf(xp: number): { level: number; from: number; to: number; progress: number } {
  const x = Math.max(0, Math.floor(xp));
  let level = 1;
  while (levelStart(level + 1) <= x && level < 999) level++;
  const from = levelStart(level);
  const to = levelStart(level + 1);
  return { level, from, to, progress: Math.round(((x - from) / (to - from)) * 100) };
}

// ── Days, streak, freezes ─────────────────────────────────────────────────────────────────────────────────────────

/** Days where the small daily task was done: 3 roles seen, or any other action (saving, CV, follow-up, a status...). */
export function activeDays(actions: GameAction[]): Set<Day> {
  const views = new Map<Day, number>();
  const out = new Set<Day>();
  for (const a of actions) {
    if (a.kind === "view") views.set(a.day, (views.get(a.day) ?? 0) + 1);
    else out.add(a.day);
  }
  for (const [d, n] of views) if (n >= DAILY_VIEWS) out.add(d);
  return out;
}
export const DAILY_VIEWS = 3;

export type Pause = { from: Day; to: Day | null };
export const inPause = (pauses: readonly Pause[], d: Day) => pauses.some((p) => p.from <= d && (p.to == null || d <= p.to));

/**
 * The current streak: active days in a row up to today. Today not done yet does not break it (it shows "today
 * pending"). A frozen day (a freeze spent) or a paused day keeps the chain without adding to it.
 */
export function streakOf(today: Day, active: ReadonlySet<Day>, frozen: ReadonlySet<Day>, pauses: readonly Pause[]): { days: number; todayDone: boolean } {
  const todayDone = active.has(today);
  let days = todayDone ? 1 : 0;
  let d = addDays(today, -1);
  for (let i = 0; i < 3660; i++) {
    if (active.has(d)) days++;
    else if (!frozen.has(d) && !inPause(pauses, d)) break;
    d = addDays(d, -1);
  }
  return { days, todayDone };
}

export const MAX_FREEZES = 2;

/**
 * Settles the days between the last settled day and yesterday: a missed day while the streak is alive spends a freeze
 * (when there is one); paused days are covered for free; once the chain is broken no freeze is spent (nothing to save).
 * Pure: returns the new freezes, the days frozen now and the new settled day.
 */
export function settleStreak(input: { settled: Day; yesterday: Day; active: ReadonlySet<Day>; frozen: ReadonlySet<Day>; pauses: readonly Pause[]; freezes: number }): {
  freezes: number;
  frozenNow: Day[];
  settled: Day;
} {
  const { settled, yesterday, active, frozen, pauses } = input;
  let freezes = Math.max(0, Math.min(MAX_FREEZES, input.freezes));
  const frozenNow: Day[] = [];
  if (settled >= yesterday) return { freezes, frozenNow, settled };
  // Is the chain alive at the settled day? Walk back from it (bounded).
  let alive = false;
  let d = settled;
  for (let i = 0; i < 3660; i++) {
    if (active.has(d)) {
      alive = true;
      break;
    }
    if (!frozen.has(d) && !inPause(pauses, d)) break;
    d = addDays(d, -1);
  }
  const span = Math.min(daysBetween(settled, yesterday), 400);
  for (let i = 1; i <= span; i++) {
    const day = addDays(settled, i);
    if (active.has(day)) {
      alive = true;
      continue;
    }
    if (frozen.has(day) || inPause(pauses, day)) continue;
    if (!alive) continue;
    if (freezes > 0) {
      freezes--;
      frozenNow.push(day);
      continue;
    }
    alive = false;
  }
  return { freezes, frozenNow, settled: yesterday };
}

// ── Weekly goal ───────────────────────────────────────────────────────────────────────────────────────────────────

export const GOAL_MIN = 1;
export const GOAL_MAX = 30;
export const clampGoal = (n: number) => Math.max(GOAL_MIN, Math.min(GOAL_MAX, Math.round(Number.isFinite(n) ? n : GOAL_MIN)));

/** Suggested weekly goal from the wizard (APP-544/546): starting now → 5, extra income or exploring → 2, else 3. */
export function suggestedGoal(goal: string | null | undefined, start: string | null | undefined): number {
  if (start === "now") return 5;
  if (goal === "extra" || goal === "explore") return 2;
  return 3;
}

/** Quality actions in the week starting `monday`. */
export const weekQuality = (actions: GameAction[], monday: Day) => {
  const end = addDays(monday, 6);
  return actions.filter((a) => isQuality(a.kind) && a.day >= monday && a.day <= end).length;
};

/**
 * Weeks (this one and the one before) whose goal is now met and were not credited yet: each one earns a freeze
 * (max 2 held). Older weeks are never re-judged (a lower goal later does not rewrite history).
 */
export function creditWeeks(input: { today: Day; actions: GameAction[]; goal: number; credited: readonly string[]; startedDay: Day | null; freezes: number }): { weeks: Day[]; freezes: number } {
  const thisWeek = weekOf(input.today);
  const candidates = [addDays(thisWeek, -7), thisWeek].filter((w) => !input.startedDay || addDays(w, 6) >= input.startedDay);
  const weeks = candidates.filter((w) => !input.credited.includes(w) && weekQuality(input.actions, w) >= clampGoal(input.goal));
  return { weeks, freezes: Math.min(MAX_FREEZES, Math.max(0, input.freezes) + weeks.length) };
}

/** Longest run of consecutive weeks (Mondays) in a list. */
export function weeksInARow(weeks: readonly string[]): number {
  const set = new Set(weeks);
  let best = 0;
  for (const w of set) {
    if (set.has(addDays(w, -7))) continue;
    let n = 0;
    let d = w;
    while (set.has(d)) {
      n++;
      d = addDays(d, 7);
    }
    best = Math.max(best, n);
  }
  return best;
}

// ── Missions and chest ────────────────────────────────────────────────────────────────────────────────────────────

export type MissionKind = "view3" | "save1" | "quality1" | "cv" | "followup" | "status";
export type Mission = { kind: MissionKind; done: number; target: number };

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * The 3 missions of a day (stable for the day): one small one (see 3 roles or save 1, alternating), one quality
 * application, and a third that rotates among improving the CV, a follow-up (only with follow-ups due) and logging a
 * status (only with active applications).
 */
export function missionsFor(day: Day, ctx: { followupsDue: boolean; hasActive: boolean }): MissionKind[] {
  const h = hash(day);
  const small: MissionKind = h % 2 ? "view3" : "save1";
  const other: MissionKind = small === "view3" ? "save1" : "view3";
  const pool: MissionKind[] = ["cv", ...(ctx.followupsDue ? (["followup"] as const) : []), ...(ctx.hasActive ? (["status"] as const) : []), other];
  return [small, "quality1", pool[(h >>> 3) % pool.length]!];
}

/** Progress of each mission on a day. */
export function missionProgress(kinds: MissionKind[], actions: GameAction[], day: Day): Mission[] {
  const today = actions.filter((a) => a.day === day);
  const n = (k: ActionKind) => today.filter((a) => a.kind === k).length;
  return kinds.map((kind) => {
    switch (kind) {
      case "view3":
        return { kind, done: Math.min(DAILY_VIEWS, n("view")), target: DAILY_VIEWS };
      case "save1":
        return { kind, done: Math.min(1, n("save")), target: 1 };
      case "quality1":
        // "Candidata-te a 1 vaga com CV": a quality application (with a CV, or confirmed), not any quality action.
        return { kind, done: Math.min(1, n("apply_cv") + n("apply_confirmed")), target: 1 };
      case "cv":
        return { kind, done: Math.min(1, n("cv")), target: 1 };
      case "followup":
        return { kind, done: Math.min(1, n("followup")), target: 1 };
      case "status":
        return { kind, done: Math.min(1, today.filter((a) => a.kind === "status" || a.kind === "apply_bulk" || isQuality(a.kind)).length), target: 1 };
    }
  });
}
export const missionsDone = (m: Mission[]) => m.filter((x) => x.done >= x.target).length;
export const chestOpen = (m: Mission[]) => m.length > 0 && missionsDone(m) === m.length;

/** Days with all 3 missions done needed in a week (plus the weekly goal) for a "full week". */
export const FULL_WEEK_CHEST_DAYS = 5;
export const fullWeek = (goalMet: boolean, chestDays: number) => goalMet && chestDays >= FULL_WEEK_CHEST_DAYS;

// ── Reminder ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Reminders in a row with no activity that day after which reminders stop (until the person is active again). */
export const REMINDER_STOP_AFTER = 3;

/**
 * The daily reminder (bell only): at most one per day, from the chosen hour, only while today's task is not done,
 * never while paused or hidden. A previous reminder with no activity that day counts as a miss; after 3 misses in a
 * row they stop; any activity after the last reminder starts them again.
 */
export function reminderDecision(input: {
  today: Day;
  hour: number;
  reminderHour: number | null;
  reminderDay: Day | null;
  misses: number;
  active: ReadonlySet<Day>;
  paused: boolean;
  hidden: boolean;
}): { send: boolean; misses: number } {
  const { today, hour, reminderHour, reminderDay, active } = input;
  let misses = Math.max(0, input.misses);
  let answered = false;
  if (reminderDay) {
    // Activity on any day from the last reminder until today answers it.
    for (let d = reminderDay; d <= today; d = addDays(d, 1)) if (active.has(d)) answered = true;
    if (answered) misses = 0;
  }
  if (reminderHour == null || input.paused || input.hidden) return { send: false, misses };
  if (reminderDay === today || active.has(today) || hour < reminderHour) return { send: false, misses };
  const missed = reminderDay != null && !answered && misses < REMINDER_STOP_AFTER ? misses + 1 : misses;
  if (missed >= REMINDER_STOP_AFTER) return { send: false, misses: missed };
  return { send: true, misses: missed };
}

/** Which of the rotating reminder lines to use today (stable per day). */
export const reminderLine = (today: Day, count: number) => hash(`r${today}`) % Math.max(1, count);

// ── Milestones, path and rejection ────────────────────────────────────────────────────────────────────────────────

export const MILESTONES = ["profile-complete", "first-application", "first-interview", "first-offer", "first-payment", "weeks-4"] as const;
export type MilestoneKey = (typeof MILESTONES)[number];

/** Key stored in `uiTips.celebrated` (first-application is shared with APP-535, so it never celebrates twice). */
export const milestoneKey = (m: MilestoneKey) => (m === "first-application" ? "first-application" : `m:${m}`);

/** The journey path, in order. */
export const PATH: MilestoneKey[] = ["profile-complete", "first-application", "first-interview", "first-offer", "first-payment"];
export type PathNode = { key: MilestoneKey; state: "done" | "current" | "locked" };
export function pathNodes(reached: ReadonlySet<MilestoneKey>): PathNode[] {
  let current = false;
  return PATH.map((key) => {
    if (reached.has(key)) return { key, state: "done" as const };
    if (!current) {
      current = true;
      return { key, state: "current" as const };
    }
    return { key, state: "locked" as const };
  });
}

/** Stage a rejection came from: the CV/screening stage, a test, or an interview. */
export type RejectionStage = "screening" | "test" | "interview";
export const rejectionStage = (from: string | null): RejectionStage => (from === "TEST" ? "test" : from === "INTERVIEW" || from === "OFFER" ? "interview" : "screening");

/**
 * The tip after a rejection: 3 or more at the same stage → the tip for that stage (CV, test practice, interview
 * preparation); otherwise the general one. Never "you failed".
 */
export function rejectionTip(rejections: { from: string | null }[]): RejectionStage | "general" {
  const count = new Map<RejectionStage, number>();
  for (const r of rejections) count.set(rejectionStage(r.from), (count.get(rejectionStage(r.from)) ?? 0) + 1);
  let best: RejectionStage | "general" = "general";
  let n = 2;
  for (const [k, v] of count) if (v > n) {
    best = k;
    n = v;
  }
  return best;
}

/** Calendar of the streak: the last `weeks` weeks (Monday first), each day active, frozen, paused, missed or future. */
export type CalendarDay = { day: Day; state: "active" | "frozen" | "paused" | "missed" | "future" | "today" };
export function streakCalendar(today: Day, weeks: number, active: ReadonlySet<Day>, frozen: ReadonlySet<Day>, pauses: readonly Pause[], startedDay: Day | null): CalendarDay[][] {
  const first = addDays(weekOf(today), -7 * (weeks - 1));
  const out: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const row: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, w * 7 + i);
      const state: CalendarDay["state"] = active.has(day)
        ? "active"
        : day > today
          ? "future"
          : day === today
            ? "today"
            : frozen.has(day)
              ? "frozen"
              : inPause(pauses, day)
                ? "paused"
                : startedDay && day < startedDay
                  ? "future"
                  : "missed";
      row.push({ day, state });
    }
    out.push(row);
  }
  return out;
}

// ── Stored JSON (defensive readers) ───────────────────────────────────────────────────────────────────────────────

export const readDays = (v: unknown, max = 60): Day[] => (Array.isArray(v) ? v.filter(isDay).slice(-max) : []);
export function readPauses(v: unknown): Pause[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((p): p is { from: Day; to: Day | null } => !!p && typeof p === "object" && isDay((p as Pause).from) && ((p as Pause).to == null || isDay((p as Pause).to)))
    .map((p) => ({ from: p.from, to: p.to ?? null }))
    .slice(-10);
}
/** Starts or ends a pause today. Ending one on the day it started removes it. */
export function togglePause(pauses: readonly Pause[], today: Day, on: boolean): Pause[] {
  const list = pauses.map((p) => ({ ...p }));
  const open = list.find((p) => p.to == null);
  if (on) {
    if (!open) list.push({ from: today, to: null });
  } else if (open) {
    if (open.from >= today) list.splice(list.indexOf(open), 1);
    else open.to = addDays(today, -1);
  }
  return list.slice(-10);
}
