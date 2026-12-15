import { zonedToUtc } from "../reminders/engine";

/**
 * APP-554 · gamification engine (pure). Round 2 "estilo Duolingo, sem culpa", fix round 1 decisions:
 * - XP and the weekly goal come from a LEDGER written when the action happens (one row per event, unique per account,
 *   kind and reference), with the quality fixed at that moment (I2/M7). A daily summary row per account is updated in
 *   the same transaction; screens read only the summary (I5). Undo deletes the ledger row and its summary delta.
 * - Daily small streak; freezes earned when the weekly goal is reached (max 2, M1: "earned" only if the count grew);
 *   a day is paused only when a pause covered the whole local day (I7); hiding the game counts as a pause (M6).
 * - Freezes, streak and weeks in a row are REPLAYED from the summary rows on every read (no writes on page views).
 * Days are YYYY-MM-DD in the account's time zone; a week is its Monday.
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

// ── Ledger kinds and XP ───────────────────────────────────────────────────────────────────────────────────────────

/**
 * Ledger kinds. `quality` count for the weekly goal (once) and give high XP; `low` give a little XP, capped per day;
 * `bonus` is the daily chest; `none` is logged for the streak only (an application with no CV and not confirmed).
 */
export type GameKind =
  | "apply_cv"
  | "apply_confirmed"
  | "apply_bulk"
  | "followup"
  | "interview"
  | "offer"
  | "rejection"
  | "interview_prep"
  | "view"
  | "save"
  | "cv"
  | "status"
  | "chest"
  /** Avi fase 4 · a micro-lesson done (10 XP, at most 1 a day, never league, never the weekly goal; keeps the day active). */
  | "lesson";

export type Tier = "quality" | "low" | "bonus" | "none";
export const XP_RULES: Record<GameKind, { xp: number; tier: Tier }> = {
  apply_cv: { xp: 30, tier: "quality" },
  apply_confirmed: { xp: 20, tier: "quality" },
  apply_bulk: { xp: 0, tier: "none" },
  followup: { xp: 25, tier: "quality" },
  interview: { xp: 40, tier: "quality" },
  offer: { xp: 50, tier: "quality" },
  rejection: { xp: 20, tier: "quality" },
  interview_prep: { xp: 25, tier: "quality" },
  view: { xp: 2, tier: "low" },
  save: { xp: 5, tier: "low" },
  cv: { xp: 5, tier: "low" },
  status: { xp: 2, tier: "low" },
  chest: { xp: 15, tier: "bonus" },
  lesson: { xp: 10, tier: "bonus" },
};
/** Avi fase 4 · micro-lessons that give XP per day. */
export const LESSONS_PER_DAY = 1;
/** Most low-value XP per day (seeing, saving, CV edits, status changes). */
export const LOW_XP_DAILY_CAP = 20;
/** F2-I1: applications with no listing opened and no job link ("manual") give XP for at most 3 per day. */
export const MANUAL_APPLIES_PER_DAY = 3;
/** F2R2-I1 · applications opened through the apply flow that give league XP, per day. */
export const LEAGUE_APPLIES_PER_DAY = 5;
/** Most stage events per day (interview, offer and rejection together) that give XP and count for the goal (R2-I1). */
export const STAGE_EVENTS_PER_DAY = 3;
/** Kept for readers of round 1: rejections are inside the stage cap. */
export const REJECTIONS_PER_DAY = STAGE_EVENTS_PER_DAY;
/** An application must exist this long before an interview, offer or rejection move counts (I1). */
export const STAGE_MIN_AGE_MS = 24 * 3_600_000;

/** One account-day of the incremental summary (ProGameDaily). */
export type DayRow = {
  day: Day;
  views: number;
  saves: number;
  cv: number;
  statusLogs: number;
  followups: number;
  applyCv: number;
  quality: number;
  qualityXp: number;
  lowXp: number;
  bonusXp: number;
  rejections: number;
  /** Phase 2 F2-I1 · quality XP that counts in the league (manual applications never do). */
  leagueXp: number;
  /** Avi fase 4 · micro-lessons done that day (they keep the day active). */
  lessons: number;
};
export const emptyDay = (day: Day): DayRow => ({ day, views: 0, saves: 0, cv: 0, statusLogs: 0, followups: 0, applyCv: 0, quality: 0, qualityXp: 0, lowXp: 0, bonusXp: 0, rejections: 0, leagueXp: 0, lessons: 0 });

/** What one ledger row adds to its day (the undo subtracts the same). `cvAtConfirm` = a CV was linked at that moment. */
export function dayDelta(kind: GameKind, xp: number, quality: number, cvAtConfirm = false, leagueXp = 0): Partial<Omit<DayRow, "day">> {
  const tier = XP_RULES[kind].tier;
  const d: Partial<Omit<DayRow, "day">> = {};
  if (tier === "quality") {
    d.qualityXp = xp;
    d.quality = quality;
    if (leagueXp) d.leagueXp = leagueXp;
  } else if (tier === "low") d.lowXp = xp;
  else if (tier === "bonus") d.bonusXp = xp;
  if (kind === "view") d.views = 1;
  if (kind === "save") d.saves = 1;
  if (kind === "cv") d.cv = 1;
  if (kind === "status" || kind === "apply_bulk") d.statusLogs = 1;
  if (kind === "followup") d.followups = 1;
  if (kind === "rejection") d.rejections = 1;
  if (kind === "lesson") d.lessons = 1;
  if ((kind === "apply_cv" || kind === "apply_confirmed") && cvAtConfirm) d.applyCv = 1;
  // An application or a stage move is also a status logged (the streak's "registar estado").
  if (kind === "apply_cv" || kind === "apply_confirmed" || kind === "interview" || kind === "offer" || kind === "rejection") d.statusLogs = 1;
  return d;
}

/** Total XP from the summary rows: quality XP in full, low-value XP capped per day, chest bonus. */
export function xpOfDays(rows: readonly DayRow[]): number {
  let xp = 0;
  for (const r of rows) xp += r.qualityXp + Math.min(LOW_XP_DAILY_CAP, Math.max(0, r.lowXp)) + r.bonusXp;
  return Math.max(0, xp);
}

/** The small daily task: 3 roles seen, or any save, CV edit, status, follow-up or quality action. */
export const DAILY_VIEWS = 3;
export const isActiveDay = (r: DayRow | undefined) => !!r && (r.views >= DAILY_VIEWS || r.saves > 0 || r.cv > 0 || r.statusLogs > 0 || r.followups > 0 || r.quality > 0 || (r.lessons ?? 0) > 0);

/**
 * I1: an interview, offer or rejection only gives XP (and its milestone) on an application with real signals: opened
 * from the listing in the apply flow, or linked to a job, and created more than 24 h before that move.
 */
export function stageSignals(app: { listingOpenedAt: Date | null; jobSlug: string | null; createdAt: Date }, at: Date): boolean {
  return (!!app.listingOpenedAt || !!app.jobSlug) && at.getTime() - app.createdAt.getTime() > STAGE_MIN_AGE_MS;
}

/**
 * Stage XP: once per application for the highest stage reached (interview 40 → offer 50 in all). The first stage move
 * counts for the weekly goal; moving up to Oferta adds only the difference and does not count again.
 */
export function stageXp(stage: "interview" | "offer", hadInterview: boolean): { xp: number; quality: number } {
  if (stage === "interview") return { xp: XP_RULES.interview.xp, quality: 1 };
  return hadInterview ? { xp: XP_RULES.offer.xp - XP_RULES.interview.xp, quality: 0 } : { xp: XP_RULES.offer.xp, quality: 1 };
}

/** I3: a follow-up counts only on an application in Candidatada / Sem resposta, 5+ days after applying, max 1 per 7 days. */
export const FOLLOWUP_MIN_DAYS = 5;
export const FOLLOWUP_EVERY_DAYS = 7;
export function followupAllowed(app: { status: string; appliedAt: Date | null }, lastFollowupDay: Day | null, today: Day, timeZone: string): boolean {
  if (app.status !== "APPLIED" && app.status !== "NO_REPLY") return false;
  if (!app.appliedAt || daysBetween(dayIn(timeZone, app.appliedAt), today) < FOLLOWUP_MIN_DAYS) return false;
  return !lastFollowupDay || daysBetween(lastFollowupDay, today) >= FOLLOWUP_EVERY_DAYS;
}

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

// ── Pauses (I7, M6) ───────────────────────────────────────────────────────────────────────────────────────────────

/** A pause period as instants (ISO). `hidden` = the person hid the game in Definições (counts as a pause). */
/**
 * A pause period as instants (ISO). `hidden` = the person hid the game in Definições: it freezes the streak with no
 * limit and does not use the pause allowance (R3-M2). `capMs` is computed on read (never stored): how long a
 * "pause" may last, min(4 weeks, what is left of the 8 weeks per 12 months when it started) (R3-M1).
 */
export type Pause = { from: string; to: string | null; kind?: "pause" | "hidden"; capMs?: number };

const isIso = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
export function readPauses(v: unknown): Pause[] {
  if (!Array.isArray(v)) return [];
  const list = v
    .filter((p): p is Pause => !!p && typeof p === "object" && isIso((p as Pause).from) && ((p as Pause).to == null || isIso((p as Pause).to)))
    .map((p) => ({ from: p.from, to: p.to ?? null, kind: p.kind === "hidden" ? ("hidden" as const) : ("pause" as const) }));
  return withCaps(list);
}

/** Sets `capMs` on every "pause" (chronological): 4 weeks at most, and never past the 8-weeks-per-12-months allowance. */
export function withCaps(pauses: readonly Pause[]): Pause[] {
  const out = pauses.map((p) => ({ ...p, capMs: (p.kind ?? "pause") === "hidden" ? Number.POSITIVE_INFINITY : 0 }));
  const order = out.filter((p) => p.kind !== "hidden").sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
  for (const p of order) {
    const start = Date.parse(p.from);
    let used = 0;
    for (const q of order) {
      if (q === p || Date.parse(q.from) >= start) continue;
      const a = Math.max(Date.parse(q.from), start - 365 * DAY_MS);
      const b = Math.min(q.to == null ? start : Date.parse(q.to), Date.parse(q.from) + q.capMs, start);
      if (b > a) used += b - a;
    }
    p.capMs = Math.max(0, Math.min(PAUSE_MAX_DAYS * DAY_MS, PAUSE_BUDGET_DAYS * DAY_MS - used));
  }
  return out;
}

/** Opens (on) or closes (off) a pause of one kind at `now`. Full history kept; touching periods are merged. */
export function togglePause(pauses: readonly Pause[], now: Date, on: boolean, kind: "pause" | "hidden" = "pause"): Pause[] {
  // R3-M3: an open pause past its cap is closed first (idempotent), so it never blocks a new one.
  const list = storedPauses(closeExpired(pauses, now));
  const open = list.find((p) => p.to == null && (p.kind ?? "pause") === kind);
  const at = now.toISOString();
  if (on && !open) list.push({ from: at, to: null, kind });
  if (!on && open) open.to = at;
  return list.filter((p) => p.to == null || Date.parse(p.to) > Date.parse(p.from));
}

/** What is stored (the cap is computed on read, never saved). */
export const storedPauses = (ps: readonly Pause[]): Pause[] => ps.map((p) => ({ from: p.from, to: p.to, kind: p.kind }));

/** Pure: open pauses past their cap get their real end written (what the server stores; idempotent). */
export function closeExpired(pauses: readonly Pause[], now: Date): Pause[] {
  const capped = withCaps(pauses);
  return capped.map((p) => (p.to == null && p.kind !== "hidden" && Date.parse(p.from) + (p.capMs ?? 0) <= now.getTime() ? { ...p, to: new Date(Date.parse(p.from) + (p.capMs ?? 0)).toISOString() } : p));
}
/** R2-I5 (Lead decision, Pedro confirms): a pause lasts at most 4 weeks, then ends by itself. */
export const PAUSE_MAX_DAYS = 28;
/** At most 8 paused weeks in any rolling 12 months; after that "Estou de pausa" explains the limit. */
export const PAUSE_BUDGET_DAYS = 56;
const capOf = (p: Pause) => (p.kind === "hidden" ? Number.POSITIVE_INFINITY : (p.capMs ?? PAUSE_MAX_DAYS * DAY_MS));
/** When a pause really ends: its own end, or its cap (4 weeks / what is left of the allowance); hidden: no cap. */
export function pauseEnd(p: Pause, now: Date): number {
  const from = Date.parse(p.from);
  return Math.min(p.to == null ? now.getTime() : Date.parse(p.to), from + capOf(p));
}
export const pausedNow = (pauses: readonly Pause[], now: Date, kind?: "pause" | "hidden") =>
  pauses.some((p) => p.to == null && (!kind || (p.kind ?? "pause") === kind) && Date.parse(p.from) + capOf(p) > now.getTime());
/** An open "pause" already past its cap (the bell sends the friendly note when it closes it). */
export const expiredPause = (pauses: readonly Pause[], now: Date) => pauses.find((p) => p.to == null && p.kind !== "hidden" && Date.parse(p.from) + capOf(p) <= now.getTime()) ?? null;
/** "Estou de pausa" days used in the last 365 days (capped periods; hidden periods never count, R3-M2). */
export function pauseDaysUsed(pauses: readonly Pause[], now: Date): number {
  const since = now.getTime() - 365 * DAY_MS;
  let ms = 0;
  for (const p of pauses) {
    if (p.kind === "hidden") continue;
    const a = Math.max(Date.parse(p.from), since);
    const b = pauseEnd(p, now);
    if (b > a) ms += b - a;
  }
  return Math.floor(ms / DAY_MS);
}
export const pauseAllowed = (pauses: readonly Pause[], now: Date) => pauseDaysUsed(pauses, now) < PAUSE_BUDGET_DAYS;
/** The last day of an open pause (4 weeks after it started), for "Em pausa até …". */
export function pauseUntil(pauses: readonly Pause[], now: Date, timeZone: string): Day | null {
  const open = pauses.find((p) => p.to == null && p.kind !== "hidden" && Date.parse(p.from) + capOf(p) > now.getTime());
  return open ? dayIn(timeZone, new Date(Date.parse(open.from) + capOf(open))) : null;
}

/** Days in [from, to] fully covered by a pause (the whole local day, 00:00 to 24:00, in the account's zone). */
export function pausedDays(pauses: readonly Pause[], timeZone: string, from: Day, to: Day, now = new Date()): Set<Day> {
  const out = new Set<Day>();
  if (!pauses.length || from > to) return out;
  // Merge overlapping / touching periods first so two halves of a day still cover it.
  const spans = pauses
    .map((p) => [Date.parse(p.from), pauseEnd(p, now)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1]) last[1] = Math.max(last[1], s[1]);
    else merged.push([...s]);
  }
  for (const [a, b] of merged) {
    let d = dayIn(timeZone, new Date(a));
    if (d < from) d = from;
    const end = dayIn(timeZone, new Date(b)) < to ? dayIn(timeZone, new Date(b)) : to;
    for (let i = 0; d <= end && i < 4000; i++, d = addDays(d, 1)) {
      const start = zonedToUtc(d, "00:00", timeZone).getTime();
      const stop = zonedToUtc(addDays(d, 1), "00:00", timeZone).getTime();
      if (a <= start && b >= stop) out.add(d);
    }
  }
  return out;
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

export type GoalChange = { from: Day; goal: number };
export function readGoalHistory(v: unknown): GoalChange[] {
  if (!Array.isArray(v)) return [];
  return v.filter((g): g is GoalChange => !!g && isDay((g as GoalChange).from) && Number.isFinite((g as GoalChange).goal)).sort((a, b) => a.from.localeCompare(b.from));
}
/** The goal in force in a week: the last change made on or before that Monday (a new goal applies from this week on). */
export function goalFor(history: readonly GoalChange[], week: Day, fallback: number): number {
  let g = fallback;
  for (const c of history) if (c.from <= week) g = c.goal;
  return clampGoal(g);
}
/** Records a goal change from this week on (replacing an earlier change of the same week). */
export function withGoal(history: readonly GoalChange[], week: Day, goal: number): GoalChange[] {
  return [...history.filter((c) => c.from !== week), { from: week, goal: clampGoal(goal) }].sort((a, b) => a.from.localeCompare(b.from));
}

// ── Replay: streak, freezes, weeks ────────────────────────────────────────────────────────────────────────────────

export const MAX_FREEZES = 2;

export type Replay = {
  streak: number;
  todayDone: boolean;
  best: number;
  freezes: number;
  frozen: Set<Day>;
  /** Weeks whose goal was met → the day it was reached. */
  met: Map<Day, Day>;
  /** This week's goal reached and a freeze was added (M1: false when already at 2). */
  earnedThisWeek: boolean;
  weekQuality: number;
};

/**
 * Replays every day from the first day of the game to today: the weekly goal reached on a day adds a freeze (max 2);
 * a missed day while the streak is alive spends one, otherwise the streak ends; a fully paused day keeps the chain
 * without adding to it. Today not done yet never breaks the streak. Pure and cheap (one entry per day).
 */
export function replay(input: { startedDay: Day; today: Day; rows: ReadonlyMap<Day, DayRow>; paused: ReadonlySet<Day>; goalFor: (week: Day) => number }): Replay {
  const { startedDay, today, rows, paused } = input;
  let freezes = 0;
  const frozen = new Set<Day>();
  const met = new Map<Day, Day>();
  let cum = 0;
  let week = "";
  let alive = false;
  let run = 0;
  let best = 0;
  let earnedThisWeek = false;
  const thisWeek = weekOf(today);
  const start = startedDay <= today ? startedDay : today;
  for (let d = start, i = 0; d <= today && i < 4000; d = addDays(d, 1), i++) {
    const w = weekOf(d);
    if (w !== week) {
      week = w;
      cum = 0;
    }
    const r = rows.get(d);
    cum += r?.quality ?? 0;
    if (!met.has(w) && cum >= input.goalFor(w) && cum > 0) {
      met.set(w, d);
      if (freezes < MAX_FREEZES) {
        freezes++;
        if (w === thisWeek) earnedThisWeek = true;
      }
    }
    if (d === today) break;
    if (paused.has(d)) {
      // R2-I5: a paused day keeps the chain and never adds to it, even with activity.
      if (isActiveDay(r)) alive = true;
    } else if (isActiveDay(r)) {
      alive = true;
      run++;
    } else if (alive && freezes > 0) {
      freezes--;
      frozen.add(d);
    } else {
      alive = false;
      run = 0;
    }
    best = Math.max(best, run);
  }
  const todayDone = isActiveDay(rows.get(today));
  const streak = run + (todayDone ? 1 : 0);
  return { streak, todayDone, best: Math.max(best, streak), freezes, frozen, met, earnedThisWeek, weekQuality: cum };
}

/**
 * Weeks in a row with the goal met. Neutral (neither break nor count): a week with 3+ fully paused days, the week in
 * progress, and once per calendar month one missed week (the ticket's automatic "1 semana de pausa por mês").
 */
export function weeksRun(input: { firstWeek: Day; thisWeek: Day; met: ReadonlyMap<Day, Day>; paused: ReadonlySet<Day> }): { current: number; best: number } {
  let run = 0;
  let best = 0;
  const usedMonth = new Set<string>();
  for (let w = input.firstWeek, i = 0; w <= input.thisWeek && i < 600; w = addDays(w, 7), i++) {
    if (input.met.has(w)) {
      run++;
      best = Math.max(best, run);
      continue;
    }
    if (w === input.thisWeek) continue;
    let pausedIn = 0;
    for (let k = 0; k < 7; k++) if (input.paused.has(addDays(w, k))) pausedIn++;
    if (pausedIn >= 3) continue;
    const month = w.slice(0, 7);
    if (!usedMonth.has(month) && run > 0) {
      usedMonth.add(month);
      continue;
    }
    run = 0;
  }
  return { current: run, best };
}

// ── Missions and chest ────────────────────────────────────────────────────────────────────────────────────────────

export type MissionKind = "view3" | "save1" | "quality1" | "cv" | "status";
export type Mission = { kind: MissionKind; done: number; target: number };

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * The 3 missions of a day (stable for the day, never depends on other data): one small one (see 3 roles or save 1,
 * alternating), one application confirmed with a CV linked (G5), and a third among improving the CV, logging a status
 * and the other small one.
 */
export function missionsFor(day: Day): MissionKind[] {
  const h = hash(day);
  const small: MissionKind = h % 2 ? "view3" : "save1";
  const other: MissionKind = small === "view3" ? "save1" : "view3";
  const pool: MissionKind[] = ["cv", "status", other];
  return [small, "quality1", pool[(h >>> 3) % pool.length]!];
}

/** Progress of each mission from the day's summary row. */
export function missionProgress(kinds: MissionKind[], r: DayRow | undefined): Mission[] {
  const row = r ?? emptyDay("");
  return kinds.map((kind) => {
    switch (kind) {
      case "view3":
        return { kind, done: Math.min(DAILY_VIEWS, row.views), target: DAILY_VIEWS };
      case "save1":
        return { kind, done: Math.min(1, row.saves), target: 1 };
      case "quality1":
        return { kind, done: Math.min(1, row.applyCv), target: 1 };
      case "cv":
        return { kind, done: Math.min(1, row.cv), target: 1 };
      case "status":
        return { kind, done: Math.min(1, row.statusLogs), target: 1 };
    }
  });
}
export const missionsDone = (m: Mission[]) => m.filter((x) => x.done >= x.target).length;
export const chestOpen = (m: Mission[]) => m.length > 0 && missionsDone(m) === m.length;

// ── Reminder ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Reminders in a row with no activity that day after which reminders stop (until the person is active again). */
export const REMINDER_STOP_AFTER = 3;

/**
 * The daily reminder (bell only): at most one per day, from the chosen hour, only while today's task is not done,
 * never while paused or hidden. A previous reminder with no activity since counts as a miss; after 3 misses in a row
 * they stop; any activity after the last reminder starts them again. `lastActiveDay` is the latest active day.
 */
export function reminderDecision(input: {
  today: Day;
  hour: number;
  reminderHour: number | null;
  reminderDay: Day | null;
  misses: number;
  lastActiveDay: Day | null;
  paused: boolean;
  hidden: boolean;
}): { send: boolean; misses: number } {
  const { today, hour, reminderHour, reminderDay, lastActiveDay } = input;
  let misses = Math.max(0, input.misses);
  const answered = !!reminderDay && !!lastActiveDay && lastActiveDay >= reminderDay;
  if (answered) misses = 0;
  if (reminderHour == null || input.paused || input.hidden) return { send: false, misses };
  if (reminderDay === today || lastActiveDay === today || hour < reminderHour) return { send: false, misses };
  const missed = reminderDay != null && !answered && misses < REMINDER_STOP_AFTER ? misses + 1 : misses;
  if (missed >= REMINDER_STOP_AFTER) return { send: false, misses: missed };
  return { send: true, misses: missed };
}

/** Which of the rotating reminder lines to use today (stable per day). */
export const reminderLine = (today: Day, count: number) => hash(`r${today}`) % Math.max(1, count);

// ── Milestones, path, rejection ───────────────────────────────────────────────────────────────────────────────────

export const MILESTONES = ["profile-complete", "first-application", "first-interview", "first-offer", "first-payment", "weeks-4"] as const;
export type MilestoneKey = (typeof MILESTONES)[number];
export const isMilestone = (v: unknown): v is MilestoneKey => typeof v === "string" && (MILESTONES as readonly string[]).includes(v);

/** Reached milestones { key: day } and the celebration queue, read defensively. */
export function readMilestones(v: unknown): Partial<Record<MilestoneKey, Day>> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Partial<Record<MilestoneKey, Day>> = {};
  for (const [k, d] of Object.entries(v)) if (isMilestone(k) && isDay(d)) out[k] = d;
  return out;
}
export const readQueue = (v: unknown): MilestoneKey[] => (Array.isArray(v) ? v.filter(isMilestone) : []);

/**
 * Adds newly reached milestones: each goes into `reached` and to the end of the celebration queue, once. Already
 * reached keys change nothing (a milestone never celebrates twice).
 */
export function reachMilestones(reached: Partial<Record<MilestoneKey, Day>>, queue: readonly MilestoneKey[], keys: readonly MilestoneKey[], day: Day) {
  const r = { ...reached };
  const q = [...queue];
  for (const k of keys) {
    if (r[k]) continue;
    r[k] = day;
    q.push(k);
  }
  return { reached: r, queue: q, changed: q.length !== queue.length };
}

/** The journey path, in order. */
export const PATH: MilestoneKey[] = ["profile-complete", "first-application", "first-interview", "first-offer", "first-payment"];
export type PathNode = { key: MilestoneKey; state: "done" | "current" | "todo" };
export function pathNodes(reached: ReadonlySet<string>): PathNode[] {
  let current = false;
  return PATH.map((key) => {
    if (reached.has(key)) return { key, state: "done" as const };
    if (!current) {
      current = true;
      return { key, state: "current" as const };
    }
    return { key, state: "todo" as const };
  });
}

export type RejectionStage = "screening" | "test" | "interview";
export const rejectionStage = (from: string | null): RejectionStage => (from === "TEST" ? "test" : from === "INTERVIEW" || from === "OFFER" ? "interview" : "screening");

/** The tip after a rejection: 3 or more at the same stage → that stage's tip; otherwise the general one. */
export function rejectionTip(rejections: { from: string | null }[]): RejectionStage | "general" {
  const count = new Map<RejectionStage, number>();
  for (const r of rejections) count.set(rejectionStage(r.from), (count.get(rejectionStage(r.from)) ?? 0) + 1);
  let best: RejectionStage | "general" = "general";
  let n = 2;
  for (const [k, v] of count)
    if (v > n) {
      best = k;
      n = v;
    }
  return best;
}

/** Calendar of the streak: the last `weeks` weeks (Monday first), each day active, frozen, paused, missed or future. */
export type CalendarDay = { day: Day; state: "active" | "frozen" | "paused" | "missed" | "future" | "today" };
export function streakCalendar(today: Day, weeks: number, rows: ReadonlyMap<Day, DayRow>, frozen: ReadonlySet<Day>, paused: ReadonlySet<Day>, startedDay: Day | null): CalendarDay[][] {
  const first = addDays(weekOf(today), -7 * (weeks - 1));
  const out: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const row: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, w * 7 + i);
      const state: CalendarDay["state"] = isActiveDay(rows.get(day))
        ? "active"
        : day > today
          ? "future"
          : day === today
            ? "today"
            : frozen.has(day)
              ? "frozen"
              : paused.has(day)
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

export const readDays = (v: unknown, max = 400): Day[] => (Array.isArray(v) ? v.filter(isDay).slice(-max) : []);
