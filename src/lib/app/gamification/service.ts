import { cache } from "react";
import { headers } from "next/headers";
import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { accountTransaction } from "@/lib/app/account-transaction";
import { getAppSettings, type AppSettings } from "@/lib/app/settings";
import { gameQueryFromPath, gamificationOn } from "./gate";
import { isMonday, leagueWeek, leagueXp, weekSummary, type WeekSummary } from "./phase2";
import {
  addDays,
  chestOpen,
  clampGoal,
  dayDelta,
  dayIn,
  emptyDay,
  followupAllowed,
  goalFor,
  hourIn,
  isActiveDay,
  levelOf,
  MILESTONES,
  missionProgress,
  missionsDone,
  missionsFor,
  pathNodes,
  pausedDays,
  pausedNow,
  pauseAllowed,
  pauseUntil,
  expiredPause,
  closeExpired,
  storedPauses,
  togglePause,
  withGoal,
  type GoalChange,
  reachMilestones,
  readGoalHistory,
  readMilestones,
  readPauses,
  readQueue,
  rejectionTip,
  STAGE_EVENTS_PER_DAY,
  MANUAL_APPLIES_PER_DAY,
  LEAGUE_APPLIES_PER_DAY,
  reminderDecision,
  reminderLine,
  replay,
  stageSignals,
  stageXp,
  streakCalendar,
  suggestedGoal,
  weekOf,
  weeksRun,
  xpOfDays,
  XP_RULES,
  type CalendarDay,
  type Day,
  type DayRow,
  type GameKind,
  type MilestoneKey,
  type Mission,
  type PathNode,
  type RejectionStage,
} from "./engine";

/**
 * APP-554 · gamification on the server (fix round 1).
 * - Read path (`gameView`): the state row + the daily summary rows, computed once per request (React `cache`), no writes.
 *   With the switch off nothing gamification-related runs (only the cached AppSetting read every page already does).
 * - Write path (`gameRecord` and the hooks): one ledger row per event (unique per account, kind and reference), the
 *   summary delta in the same transaction, milestones queued, the daily chest and the weekly reward. Only from actions.
 */
type Account = { id: string; email?: string | null; timezone?: string | null };
type PayingAccount = Account & { plan?: string | null; stripeSubId?: string | null };
const tzOf = (a: Account) => a.timezone || "Europe/Lisbon";

/** AppSetting read once per request (layout, page and bell share it). */
export const appSettingsCached = cache(getAppSettings);

/** The switch for this request: `gamification` on/preview (dev `?game=` override). Not the person's choice. */
export async function gameSwitchOn(account: { email?: string | null } | null, settings?: AppSettings): Promise<boolean> {
  if (!account) return false;
  const s = settings ?? (await appSettingsCached());
  if (s.gamification === "off" && process.env.NODE_ENV !== "development") return false;
  // Since APP-539 v2 is the only App UI, so only the game switch (and the dev `?game=` override) decides.
  const path = (await headers()).get("x-app-path");
  return gamificationOn(s, account, { query: gameQueryFromPath(path) });
}

type StateRow = NonNullable<Awaited<ReturnType<ReturnType<typeof appDb>["proGameState"]["findUnique"]>>>;

/** R2-I4: the one place the weekly goal is read: the person's chosen goal (history), else the wizard suggestion. */
export function goalFn(state: { weeklyGoal: number | null; goalHistory: unknown } | null, suggestion: number): (week: Day) => number {
  const history: GoalChange[] = readGoalHistory(state?.goalHistory);
  const fallback = clampGoal(state?.weeklyGoal ?? suggestion);
  return (w: Day) => goalFor(history, w, fallback);
}
async function suggestionFor(accountId: string): Promise<number> {
  const a = await appDb().proProfile.findUnique({ where: { accountId }, select: { goal: true, goalMain: true, startWhen: true } });
  return suggestedGoal(a?.goalMain ?? a?.goal ?? null, a?.startWhen ?? null);
}

// ── Read path ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type GameData = {
  today: Day;
  streak: { days: number; todayDone: boolean; best: number; freezes: number; paused: boolean; pauseUntil: Day | null; pauseLimited: boolean };
  xp: { total: number; level: number; from: number; to: number; progress: number };
  week: { goal: number; chosen: boolean; suggested: number; done: number; met: boolean; earnedFreeze: boolean; freezesFull: boolean };
  missions: { items: (Mission & { href: string })[]; done: number; chest: boolean };
  prefs: { sound: boolean; reminderHour: number | null; hidden: boolean };
  rejection: { tip: RejectionStage | "general" } | null;
  path: PathNode[];
  calendar: CalendarDay[][];
  milestones: { key: MilestoneKey; reached: boolean }[];
  /** Milestones waiting for their dialog (one is shown per visit). */
  pending: number;
  /** First days: the mascot waves. */
  fresh: boolean;
  /** The coach pose for the top of Progresso and the missions card. */
  mood: "pause" | "console" | "goal" | "streak" | "start";
  /** false = an older account before its first action (Progresso shows its history read-only, R2-M3). */
  hasState: boolean;
  /** APP-554 phase 2 · last week in numbers, on the person's Monday (their time zone); null on other days. */
  summary: WeekSummary | null;
};
export type GameBarData = { streak: number; todayDone: boolean; paused: boolean; freezes: number; xp: number; level: number };

export const toRow = (r: { day: string } & Omit<DayRow, "day">): DayRow => ({
  day: r.day,
  views: r.views,
  saves: r.saves,
  cv: r.cv,
  statusLogs: r.statusLogs,
  followups: r.followups,
  applyCv: r.applyCv,
  quality: r.quality,
  qualityXp: r.qualityXp,
  lowXp: r.lowXp,
  bonusXp: r.bonusXp,
  rejections: r.rejections,
  leagueXp: r.leagueXp,
  lessons: r.lessons ?? 0,
});

/** Pure: the screen data from the state and the summary rows (exported for tests and the measurement script). */
export function computeView(input: { state: StateRow | null; rows: DayRow[]; today: Day; timeZone: string; suggestion: number; base: string; rejection: RejectionStage | "general" | null; now?: Date; forceSummary?: boolean }): GameData {
  const { state, today } = input;
  const rows = new Map(input.rows.map((r) => [r.day, r]));
  const startedDay = state?.startedDay ?? today;
  const pauses = readPauses(state?.pauses);
  const paused = pausedDays(pauses, input.timeZone, startedDay, today, input.now);
  const history = readGoalHistory(state?.goalHistory);
  const goalOf = goalFn(state, input.suggestion);
  const r = replay({ startedDay, today, rows, paused, goalFor: goalOf });
  const week = weekOf(today);
  const goal = goalOf(week);
  const items = missionProgress(missionsFor(today), rows.get(today));
  const reached = readMilestones(state?.milestones);
  const reachedSet = new Set(Object.keys(reached) as MilestoneKey[]);
  const xpTotal = xpOfDays(input.rows);
  const lv = levelOf(xpTotal);
  const href = (k: Mission["kind"]) => (k === "cv" ? `${input.base}/cv` : k === "status" ? `${input.base}/applications` : `${input.base}/jobs`);
  const now = input.now ?? new Date();
  const isPaused = pausedNow(pauses, now);
  return {
    today,
    streak: { days: r.streak, todayDone: r.todayDone, best: r.best, freezes: r.freezes, paused: isPaused, pauseUntil: pauseUntil(pauses, now, input.timeZone), pauseLimited: !isPaused && !pauseAllowed(pauses, now) },
    xp: { total: xpTotal, ...lv },
    week: { goal, chosen: state?.weeklyGoal != null || history.length > 0, suggested: clampGoal(input.suggestion), done: r.weekQuality, met: r.weekQuality >= goal, earnedFreeze: r.earnedThisWeek, freezesFull: r.met.has(week) && !r.earnedThisWeek },
    missions: { items: items.map((m) => ({ ...m, href: href(m.kind) })), done: missionsDone(items), chest: chestOpen(items) },
    prefs: { sound: state?.sound ?? false, reminderHour: state?.reminderHour ?? null, hidden: state?.hidden ?? false },
    rejection: input.rejection ? { tip: input.rejection } : null,
    path: pathNodes(reachedSet),
    calendar: streakCalendar(today, 5, rows, r.frozen, paused, startedDay),
    milestones: MILESTONES.map((key) => ({ key, reached: reachedSet.has(key) })),
    pending: readQueue(state?.celebrate).length,
    fresh: !state || startedDay >= addDays(today, -2),
    mood: isPaused ? "pause" : input.rejection ? "console" : r.weekQuality >= goal ? "goal" : r.streak > 0 ? "streak" : "start",
    hasState: !!state,
    summary: (() => {
      // Phase 2 · Monday card: last week, only when the game existed for the whole of it (or forced in development).
      const last = addDays(week, -7);
      if (!(isMonday(today) || input.forceSummary) || !state || (state.startedDay ?? today) > addDays(last, 6)) return null;
      const pausedLast = [...paused].filter((d) => d >= last && d <= addDays(last, 6)).length;
      return weekSummary(input.rows, last, goalOf(last), isActiveDay, pausedLast);
    })(),
  };
}

/**
 * The game for this request, or null when the switch is off or the person hid it. Once per request (cached by
 * account id). Reads: the state row, the summary rows and, only with a rejection in the last 3 days, those rejections.
 */
export const gameView = cache(async (accountId: string, email: string | null, timezone: string, base: string): Promise<GameData | null> => {
  if (!(await gameSwitchOn({ email }))) return null;
  const now = new Date();
  const today = dayIn(timezone, now);
  const [state, rows, answers] = await Promise.all([
    appDb().proGameState.findUnique({ where: { accountId } }),
    appDb().proGameDaily.findMany({ where: { accountId } }),
    appDb().proProfile.findUnique({ where: { accountId }, select: { goal: true, goalMain: true, startWhen: true } }),
  ]);
  if (state?.hidden) return null;
  const dayRows = rows.map(toRow);
  let rejection: RejectionStage | "general" | null = null;
  if (dayRows.some((r) => r.rejections > 0 && r.day >= addDays(today, -2))) {
    const led = await appDb().proGameEvent.findMany({ where: { accountId, kind: "rejection" }, select: { src: true } });
    const src = led.map((x) => x.src).filter((x): x is string => !!x);
    const ev = src.length ? await appDb().proApplicationEvent.findMany({ where: { id: { in: src } }, select: { from: true } }) : [];
    rejection = rejectionTip(ev);
  }
  // Development only: `?summary=1` shows the Monday card on any day (screenshot bank and QA).
  const forceSummary = process.env.NODE_ENV === "development" && /[?&]summary=1\b/.test((await headers()).get("x-app-path") ?? "");
  return computeView({ state, rows: dayRows, today, timeZone: timezone, suggestion: suggestedGoal(answers?.goalMain ?? answers?.goal ?? null, answers?.startWhen ?? null), base, rejection, now, forceSummary });
});

export const gameBar = (g: GameData | null): GameBarData | null =>
  g ? { streak: g.streak.days, todayDone: g.streak.todayDone, paused: g.streak.paused, freezes: g.streak.freezes, xp: g.xp.total, level: g.xp.level } : null;

/** R2-M3: an older account before its first action sees its history on the path and milestones (read only, no writes). */
export function withReached(g: GameData, keys: readonly MilestoneKey[]): GameData {
  const set = new Set<string>([...g.milestones.filter((m) => m.reached).map((m) => m.key), ...keys]);
  return { ...g, path: pathNodes(set), milestones: MILESTONES.map((key) => ({ key, reached: set.has(key) })) };
}

/** Milestones reached before the game existed for the account (read only; Progresso without a state row). */
export async function baselineMilestones(accountId: string, exclude: string[] = []): Promise<MilestoneKey[]> {
  const apps = await appDb().proApplication.findMany({ where: { accountId }, select: { id: true } });
  const ids = apps.map((a) => a.id);
  const has = async (to: string[]) => {
    for (let i = 0; i < ids.length; i += 500) {
      if (await appDb().proApplicationEvent.findFirst({ where: { applicationId: { in: ids.slice(i, i + 500) }, to: { in: to }, ...(exclude.length ? { id: { notIn: exclude } } : {}) }, select: { id: true } })) return true;
    }
    return false;
  };
  const [applied, interview, offer, paid, profile] = await Promise.all([
    has(["APPLIED"]),
    has(["INTERVIEW", "TEST"]),
    has(["OFFER"]),
    appDb().finEntry.findFirst({ where: { accountId, kind: "INCOME", status: "PAID" }, select: { id: true } }),
    import("@/lib/app/profile-load").then((m) => m.loadProfile(accountId)).then((p) => p.percent).catch(() => 0),
  ]);
  return [
    ...(profile >= 100 ? (["profile-complete"] as const) : []),
    ...(applied ? (["first-application"] as const) : []),
    ...(interview ? (["first-interview"] as const) : []),
    ...(offer ? (["first-offer"] as const) : []),
    ...(paid ? (["first-payment"] as const) : []),
  ];
}

// ── Write path ────────────────────────────────────────────────────────────────────────────────────────────────────

type Tx = Prisma.TransactionClient;

/**
 * The state row, created on the first ACTION (never on a page view) together with the milestone baseline (B1):
 * everything the account reached before, except the event that triggers this call, is stored as reached and is
 * never celebrated.
 */
export async function ensureState(accountId: string, today: Day, exclude: string[]): Promise<StateRow> {
  const found = await appDb().proGameState.findUnique({ where: { accountId } });
  if (found) return found;
  const base = await baselineMilestones(accountId, exclude);
  const milestones = Object.fromEntries(base.map((k) => [k, today]));
  await appDb().proGameState.createMany({ data: [{ accountId, startedDay: today, settledDay: addDays(today, -1), milestones, celebrate: [] }], skipDuplicates: true });
  return (await appDb().proGameState.findUnique({ where: { accountId } }))!;
}

/** Applies one day delta (+1 or -1 times the row's values). Returns the updated day row. */
async function applyDelta(tx: Tx, accountId: string, day: Day, delta: Partial<Omit<DayRow, "day">>, sign: 1 | -1) {
  const inc = Object.fromEntries(Object.entries(delta).map(([k, v]) => [k, { increment: (v ?? 0) * sign }]));
  const create = { ...emptyDay(day), ...Object.fromEntries(Object.entries(delta).map(([k, v]) => [k, Math.max(0, (v ?? 0) * sign)])) };
  return tx.proGameDaily.upsert({ where: { accountId_day: { accountId, day } }, create: { accountId, ...create }, update: inc });
}

export type RecordEntry = {
  kind: GameKind | "apply";
  ref: string;
  xp: number;
  quality: number;
  src?: string | null;
  milestones?: MilestoneKey[];
  /** Atomic daily cap (checked inside the locked transaction): at most `max` rows of these kinds today (R2-I1/M1). */
  cap?: { kinds: string[]; max: number; where?: { quality?: number; leagueXp?: number; viaFlow?: boolean } };
  /** Phase 2 F2-I1 · XP this row gives in the league (default: all of a stage/follow-up row, none of an application). */
  leagueXp?: number;
  /** F2R2-I1 · at most this many application rows with league XP a day (checked in the locked transaction); over it, 0. */
  leagueCap?: number;
  /** F2R2 · opened through the App's apply flow: never counted in the 3-a-day manual allowance. */
  viaFlow?: boolean;
};
type RecordCtx = { account: PayingAccount; settings?: AppSettings; exclude?: string[]; now?: Date; granted?: boolean };

/** Logical kind of an "apply" ledger row from its XP (30 with a CV at confirmation, 20 confirmed, 0 bulk). */
export const applyKind = (xp: number): GameKind => (xp >= XP_RULES.apply_cv.xp ? "apply_cv" : xp >= XP_RULES.apply_confirmed.xp ? "apply_confirmed" : "apply_bulk");
const logical = (e: { kind: string; xp: number }): GameKind => (e.kind === "apply" ? applyKind(e.xp) : (e.kind as GameKind));
const tierOf = (k: GameKind) => XP_RULES[k].tier;

/**
 * Records one event (idempotent: the same kind + reference never counts twice). Only while the switch is on and the
 * game is not hidden. Returns whether a row was added.
 */
export async function gameRecord(entry: RecordEntry, ctx: RecordCtx): Promise<false | { firstActiveToday: boolean; row: DayRow }> {
  const { account } = ctx;
  if (!(await gameSwitchOn(account, ctx.settings))) return false;
  const now = ctx.now ?? new Date();
  const tz = tzOf(account);
  const today = dayIn(tz, now);
  const state = await ensureState(account.id, today, ctx.exclude ?? []);
  if (state.hidden) return false;
  const kind = logical(entry);
  const wanted = entry.leagueXp ?? (XP_RULES[kind].tier === "quality" && entry.kind !== "apply" ? entry.xp : 0);
  const result = await accountTransaction(account.id, async (tx) => {
    const league = wanted > 0 && entry.leagueCap != null && (await leagueAppliesToday(tx, account.id, today)) >= entry.leagueCap ? 0 : wanted;
    const delta = dayDelta(kind, entry.xp, entry.quality, kind === "apply_cv", league);
    if (entry.cap && (await tx.proGameEvent.count({ where: { accountId: account.id, day: today, kind: { in: entry.cap.kinds }, ...(entry.cap.where ?? {}) } })) >= entry.cap.max) return null;
    const added = await tx.proGameEvent.createMany({
      data: [{ accountId: account.id, kind: entry.kind, ref: entry.ref.slice(0, 191), day: today, xp: entry.xp, quality: entry.quality, tier: tierOf(kind), src: entry.src ?? null, leagueXp: league, viaFlow: !!entry.viaFlow }],
      skipDuplicates: true,
    });
    if (!added.count) return null;
    const row = await applyDelta(tx, account.id, today, delta, 1);
    // Milestones reached by this event go to the queue (once); the active day is noted for the bell.
    const st = await tx.proGameState.findUniqueOrThrow({ where: { accountId: account.id } });
    const m = reachMilestones(readMilestones(st.milestones), readQueue(st.celebrate), entry.milestones ?? [], today);
    const active = isActiveDay(toRow(row));
    const firstActiveToday = active && st.lastActiveDay !== today;
    if (m.changed || firstActiveToday) {
      await tx.proGameState.update({ where: { accountId: account.id }, data: { ...(m.changed ? { milestones: m.reached, celebrate: m.queue } : {}), ...(firstActiveToday ? { lastActiveDay: today } : {}) } });
    }
    return { row: toRow(row), firstActiveToday };
  });
  if (!result) return false;
  await afterRecord(account, today, kind, result.row, result.firstActiveToday, ctx).catch(() => undefined);
  return result;
}

/** F2R2-I1 · application rows that gave league XP today (the 5-a-day league cap). */
type CountTx = { proGameEvent: { count: (a: { where: object }) => Promise<number> } };
const leagueAppliesToday = (tx: CountTx, accountId: string, day: Day) => tx.proGameEvent.count({ where: { accountId, day, kind: "apply", leagueXp: { gt: 0 } } });

/** After a row: daily chest (bonus XP), measurement rows, weekly goal (reward + "4 semanas seguidas"). */
async function afterRecord(account: PayingAccount, today: Day, kind: GameKind, row: DayRow, firstActiveToday: boolean, ctx: RecordCtx) {
  if (kind !== "chest" && chestOpen(missionProgress(missionsFor(today), row))) {
    await gameRecord({ kind: "chest", ref: today, xp: XP_RULES.chest.xp, quality: 0 }, ctx);
  }
  const quality = XP_RULES[kind].tier === "quality";
  if (!firstActiveToday && !quality) return;
  const [state, rows] = await Promise.all([appDb().proGameState.findUniqueOrThrow({ where: { accountId: account.id } }), appDb().proGameDaily.findMany({ where: { accountId: account.id } })]);
  const tz = tzOf(account);
  const map = new Map(rows.map((r) => [r.day, toRow(r)]));
  const startedDay = state.startedDay ?? today;
  const paused = pausedDays(readPauses(state.pauses), tz, startedDay, today, ctx.now);
  const r = replay({ startedDay, today, rows: map, paused, goalFor: goalFn(state, await suggestionFor(account.id)) });
  const meta: { kind: string; ref: string; day: Day }[] = [];
  if (firstActiveToday) {
    meta.push({ kind: "active_day", ref: today, day: today });
    for (const d of r.frozen) meta.push({ kind: "freeze_used", ref: d, day: d });
  }
  const week = weekOf(today);
  if (r.met.get(week) === today) {
    meta.push({ kind: "goal_met", ref: week, day: today });
    const run = weeksRun({ firstWeek: weekOf(startedDay), thisWeek: week, met: r.met, paused });
    if (run.best >= 4) await queueMilestones(account.id, ["weeks-4"], today);
    // G6: a full week = the weekly goal met. I4: only an active, paid Stripe subscription gets the reward.
    if (fullWeekRewardEligible(account, ctx.granted ?? false)) await grantChestReward(account.id, week, today, { stripePaid: true }, ctx.settings);
  }
  if (meta.length) await appDb().proGameEvent.createMany({ data: meta.map((x) => ({ accountId: account.id, ...x })), skipDuplicates: true });
}

/** I4: an active, paid Stripe subscription only (never the trial, never an offered Pro). */
export const fullWeekRewardEligible = (a: { plan?: string | null; stripeSubId?: string | null }, granted: boolean) => a.plan === "ACTIVE" && !!a.stripeSubId && !granted;

async function queueMilestones(accountId: string, keys: MilestoneKey[], today: Day) {
  await accountTransaction(accountId, async (tx) => {
    const st = await tx.proGameState.findUnique({ where: { accountId } });
    if (!st) return;
    const m = reachMilestones(readMilestones(st.milestones), readQueue(st.celebrate), keys, today);
    if (m.changed) await tx.proGameState.update({ where: { accountId }, data: { milestones: m.reached, celebrate: m.queue } });
  });
}

/** A milestone reached outside the ledger (profile complete, first payment): queued once, only while the game is on. */
export async function gameMilestone(account: Account, keys: MilestoneKey[], settings?: AppSettings) {
  if (!(await gameSwitchOn(account, settings))) return;
  const today = dayIn(tzOf(account), new Date());
  const st = await ensureState(account.id, today, []);
  if (st.hidden) return;
  await queueMilestones(account.id, keys, today);
}

type LedgerRow = { id: string; kind: string; ref: string; day: string; xp: number; quality: number; tier: string; src: string | null; leagueXp: number; viaFlow?: boolean };
/** A snapshot of removed ledger rows (kept in the delete undo token so "Desfazer" puts them back). */
export type GameRows = Omit<LedgerRow, "id">[];

/**
 * R3-I1: deleting an application takes back only what it was worth (XP, the goal count, the "com CV" mission), never the
 * activity of the day it happened: past days stay active, so a deletion never breaks a streak or spends a freeze.
 */
const valueOnly = (d: Partial<Omit<DayRow, "day">>): Partial<Omit<DayRow, "day">> => {
  const out: Partial<Omit<DayRow, "day">> = {};
  for (const k of ["qualityXp", "quality", "lowXp", "bonusXp", "applyCv", "leagueXp"] as const) if (d[k] != null) out[k] = d[k];
  return out;
};

/** Deletes ledger rows and their summary deltas; R2-M6: `lastActiveDay` follows when a day stops being active. */
async function removeRows(tx: Tx, accountId: string, rows: LedgerRow[], mode: "all" | "value" = "all") {
  const days = new Set<string>();
  for (const e of rows) {
    const k = logical(e);
    await tx.proGameEvent.delete({ where: { id: e.id } });
    if (k in XP_RULES) {
      const d = dayDelta(k, e.xp, e.quality, k === "apply_cv", e.leagueXp);
      await applyDelta(tx, accountId, e.day, mode === "value" ? valueOnly(d) : d, -1);
    }
    if (mode === "all") days.add(e.day);
  }
  const st = await tx.proGameState.findUnique({ where: { accountId }, select: { lastActiveDay: true } });
  if (st?.lastActiveDay && days.has(st.lastActiveDay)) {
    const recent = await tx.proGameDaily.findMany({ where: { accountId, day: { lte: st.lastActiveDay } }, orderBy: { day: "desc" }, take: 60 });
    const last = recent.map(toRow).find((r) => isActiveDay(r))?.day ?? null;
    if (last !== st.lastActiveDay) await tx.proGameState.update({ where: { accountId }, data: { lastActiveDay: last } });
  }
}

/** Undo of a board move: removes every ledger row that move produced and its summary delta. */
export async function gameRevokeBySrc(accountId: string, src: string) {
  await accountTransaction(accountId, async (tx) => removeRows(tx, accountId, await tx.proGameEvent.findMany({ where: { accountId, src } })));
}

/** Removes one ledger row by kind + reference (follow-up undo). */
export async function gameRevoke(accountId: string, kind: string, ref: string): Promise<boolean> {
  return accountTransaction(accountId, async (tx) => {
    const e = await tx.proGameEvent.findUnique({ where: { accountId_kind_ref: { accountId, kind, ref } } });
    if (!e) return false;
    await removeRows(tx, accountId, [e]);
    return true;
  });
}

/**
 * R2-I2: deleting an application reverses everything it gave (XP, goal count, mission progress): the rows that point at
 * it (application, stages, save, follow-ups) and the status rows of its history events. Milestones already shown stay.
 * Returns the removed rows for the delete's undo token.
 */
export async function gameRevokeApp(accountId: string, appId: string, eventIds: string[]): Promise<GameRows> {
  return accountTransaction(accountId, async (tx) => {
    const rows = await tx.proGameEvent.findMany({
      where: { accountId, OR: [{ ref: appId }, { ref: { startsWith: `${appId}:` } }, ...(eventIds.length ? [{ src: { in: eventIds } }] : [])], kind: { notIn: ["active_day", "freeze_used", "goal_met", "chest_reward", "missions"] } },
    });
    await removeRows(tx, accountId, rows, "value");
    return rows.map(({ kind, ref, day, xp, quality, tier, src, leagueXp, viaFlow }) => ({ kind, ref, day, xp, quality, tier, src, leagueXp, viaFlow: !!viaFlow }));
  });
}

/** "Desfazer" after deleting: puts the removed rows and their value back, once (the activity never left). */
export async function gameRestoreRows(accountId: string, rows: GameRows, ctx?: RecordCtx) {
  if (!rows.length) return;
  const back = await accountTransaction(accountId, async (tx) => {
    let last: { day: string; row: DayRow; kind: GameKind } | null = null;
    for (const e of rows) {
      const added = await tx.proGameEvent.createMany({ data: [{ accountId, ...e }], skipDuplicates: true });
      const k = logical(e);
      if (added.count && k in XP_RULES) {
        const row = toRow(await applyDelta(tx, accountId, e.day, valueOnly(dayDelta(k, e.xp, e.quality, k === "apply_cv", e.leagueXp)), 1));
        if (e.quality > 0) last = { day: e.day, row, kind: k };
      }
    }
    return last;
  });
  // The restore may meet the weekly goal again: the same goal-met path as every other source.
  if (back && ctx) await afterRecord(ctx.account, back.day, back.kind, back.row, false, ctx).catch(() => undefined);
}

/**
 * Hook for every board move (createApplication, changeStatus, moveApplication). Quality is fixed now (I2): "com CV"
 * only when a CV version exists or the imported file exists at this moment. Stage XP needs real signals (I1), once
 * per application for the highest stage; at most 3 rejections a day give XP.
 */
export async function gameOnMove(ctx: RecordCtx, app: { id: string; createdAt: Date; listingOpenedAt: Date | null; jobSlug: string | null; cvVersionId: string | null; cvChoice: string | null }, from: string | null, to: string, eventId: string) {
  const now = ctx.now ?? new Date();
  if (!(await gameSwitchOn(ctx.account, ctx.settings))) return;
  const c = { ...ctx, exclude: [...(ctx.exclude ?? []), eventId] };
  const accountId = ctx.account.id;
  if (to === "APPLIED") {
    const prior = await appDb().proGameEvent.findUnique({ where: { accountId_kind_ref: { accountId, kind: "apply", ref: app.id } }, select: { id: true } });
    if (!prior) {
      const [version, file] = await Promise.all([
        app.cvVersionId ? appDb().cvVersion.findFirst({ where: { id: app.cvVersionId, accountId }, select: { id: true } }) : null,
        app.cvChoice === "file" ? appDb().proCvFile.findUnique({ where: { accountId }, select: { id: true } }) : null,
      ]);
      const cv = !!version || !!file;
      // F2-I1 / F2R2-I1: only an application opened through the apply flow ("Abrir anúncio"/"Anúncio" sets
      // listingOpenedAt) counts in the league, at most 5 a day. Anything else (manual, or a saved site job marked as
      // applied without opening the listing) gives XP for at most 3 a day and never counts in the league.
      const linked = !!app.listingOpenedAt;
      const xp = cv ? XP_RULES.apply_cv.xp : 0;
      const base = { kind: "apply" as const, ref: app.id, src: eventId, milestones: ["first-application" as MilestoneKey] };
      if (!cv || linked) {
        await gameRecord({ ...base, xp, quality: cv ? 1 : 0, leagueXp: cv && linked ? xp : 0, leagueCap: LEAGUE_APPLIES_PER_DAY, viaFlow: linked }, c);
        return;
      }
      if (!(await gameRecord({ ...base, xp, quality: 1, leagueXp: 0, cap: { kinds: ["apply"], max: MANUAL_APPLIES_PER_DAY, where: { quality: 1, viaFlow: false } } }, c))) await gameRecord({ ...base, xp: 0, quality: 0, leagueXp: 0 }, c);
      return;
    }
  }
  // R2-I1: stage XP (and its milestones) only after the application was confirmed as applied (a quality "apply" row), with
  // real signals, and at most 3 stage events a day across interview, offer and rejection (atomic). R2-I3: imported rows
  // never have that row, so they never give stage XP.
  const applied = !!(await appDb().proGameEvent.findFirst({ where: { accountId, kind: "apply", ref: app.id, quality: 1 }, select: { id: true } }));
  const real = applied && stageSignals(app, now);
  const cap = { kinds: ["interview", "offer", "rejection"], max: STAGE_EVENTS_PER_DAY };
  if ((to === "INTERVIEW" || to === "TEST") && real) {
    const s = stageXp("interview", false);
    if (await gameRecord({ kind: "interview", ref: app.id, xp: s.xp, quality: s.quality, src: eventId, milestones: ["first-interview"], cap }, c)) return;
  }
  if (to === "OFFER" && real) {
    const had = !!(await appDb().proGameEvent.findUnique({ where: { accountId_kind_ref: { accountId, kind: "interview", ref: app.id } }, select: { id: true } }));
    const s = stageXp("offer", had);
    if (await gameRecord({ kind: "offer", ref: app.id, xp: s.xp, quality: s.quality, src: eventId, milestones: ["first-offer"], cap }, c)) return;
  }
  if (to === "REJECTED" && real) {
    if (await gameRecord({ kind: "rejection", ref: app.id, xp: XP_RULES.rejection.xp, quality: 1, src: eventId, cap }, c)) return;
  }
  if (to === "SAVED" && from == null) {
    await gameRecord({ kind: "save", ref: app.id, xp: XP_RULES.save.xp, quality: 0, src: eventId }, c);
    return;
  }
  if (from != null) await gameRecord({ kind: "status", ref: eventId, xp: XP_RULES.status.xp, quality: 0, src: eventId }, c);
}

/**
 * "Já te candidataste? Sim" (APP-552): the move recorded an application with no CV; the confirmation upgrades that
 * very row (same source event) to "confirmada". Undoing the move removes it (M7: later board moves are not confirmed).
 */
export async function gameConfirmApply(ctx: RecordCtx, appId: string, eventId: string) {
  if (!(await gameSwitchOn(ctx.account, ctx.settings))) return;
  const accountId = ctx.account.id;
  const done = await accountTransaction(accountId, async (tx) => {
    const e = await tx.proGameEvent.findUnique({ where: { accountId_kind_ref: { accountId, kind: "apply", ref: appId } } });
    if (!e || e.src !== eventId || e.xp !== 0) return null;
    // Confirmed "Sim" after the listing was opened in the apply flow: counts in the league (F2R2-I1), within 5 a day.
    const app = await tx.proApplication.findUnique({ where: { id: appId }, select: { listingOpenedAt: true } });
    const league = app?.listingOpenedAt && (await leagueAppliesToday(tx, accountId, e.day)) < LEAGUE_APPLIES_PER_DAY ? XP_RULES.apply_confirmed.xp : 0;
    const before = dayDelta("apply_bulk", 0, 0);
    const after = dayDelta("apply_confirmed", XP_RULES.apply_confirmed.xp, 1, false, league);
    await tx.proGameEvent.update({ where: { id: e.id }, data: { xp: XP_RULES.apply_confirmed.xp, quality: 1, tier: "quality", leagueXp: league, viaFlow: !!app?.listingOpenedAt } });
    await applyDelta(tx, accountId, e.day, before, -1);
    return { day: e.day, row: toRow(await applyDelta(tx, accountId, e.day, after, 1)) };
  });
  // R2-I4: the same goal-met path as every other source (goal record, "4 semanas", weekly reward).
  if (done) await afterRecord(ctx.account, done.day, "apply_confirmed", done.row, false, ctx).catch(() => undefined);
}

/** R2-I3: a follow-up gives XP only on an application confirmed as applied here (imported history gives none). */
export async function followupQuality(accountId: string, appId: string): Promise<boolean> {
  return !!(await appDb().proGameEvent.findFirst({ where: { accountId, kind: "apply", ref: appId, quality: 1 }, select: { id: true } }));
}

/** I3: whether a follow-up may be logged now on this application. */
export async function followupEligible(account: Account, app: { id: string; status: string; appliedAt: Date | null }, now = new Date()): Promise<boolean> {
  const tz = tzOf(account);
  const last = await appDb().proGameEvent.findFirst({ where: { accountId: account.id, kind: "followup", ref: { startsWith: `${app.id}:` } }, orderBy: { day: "desc" }, select: { day: true } });
  return followupAllowed(app, last?.day ?? null, dayIn(tz, now), tz);
}

/** M8: the CV mission needs a saved edit that changes the content. */
export async function gameCvEdit(account: Account, changed: boolean) {
  if (!changed) return;
  const today = dayIn(tzOf(account), new Date());
  await gameRecord({ kind: "cv", ref: today, xp: XP_RULES.cv.xp, quality: 0 }, { account });
}

/** A role seen in the job panel (one row per role per day). */
export async function recordJobView(account: Account, slug: string, now = new Date()) {
  if (typeof slug !== "string" || !slug) return;
  const day = dayIn(tzOf(account), now);
  const r = await gameRecord({ kind: "view", ref: `${day}:${slug}`, xp: XP_RULES.view.xp, quality: 0 }, { account, now });
  // R2-M5: the top bar refreshes when the views make today's task done (at most once a day).
  if (r && (r.firstActiveToday || r.row.views === 3)) {
    const { revalidatePath } = await import("next/cache");
    revalidatePath("/[locale]/app", "layout");
  }
}

/**
 * The full-week reward: 1 extra AI preparation, at most once a week, logged, only with its switch on and an active
 * paid Stripe subscription (I4). Optimistic claim on `chestWeek`; the credit is a ProCredit row (JOB_PREP, game:<week>).
 */
export async function grantChestReward(accountId: string, week: Day, today: Day, who: { stripePaid: boolean }, settings?: AppSettings): Promise<boolean> {
  const s = settings ?? (await appSettingsCached());
  if (!s.gamificationChestReward || !who.stripePaid) return false;
  const ref = `game:${week}`;
  const claim = await appDb().proGameState.updateMany({ where: { accountId, OR: [{ chestWeek: null }, { chestWeek: { not: week } }] }, data: { chestWeek: week } });
  if (!claim.count) return false;
  if (await appDb().proCredit.findFirst({ where: { accountId, kind: "JOB_PREP", ref }, select: { id: true } })) return false;
  await appDb().$transaction([
    appDb().proCredit.create({ data: { accountId, kind: "JOB_PREP", qty: 1, ref } }),
    appDb().proGameEvent.createMany({ data: [{ accountId, kind: "chest_reward", ref: week, day: today }], skipDuplicates: true }),
  ]);
  return true;
}

/** The next milestone to celebrate, left in the queue until the dialog is acknowledged (R2-M4). */
export async function peekMilestone(account: Account): Promise<MilestoneKey | null> {
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id }, select: { celebrate: true, hidden: true } });
  if (!st || st.hidden) return null;
  return readQueue(st.celebrate)[0] ?? null;
}

/** The dialog was closed or acknowledged: that milestone leaves the queue (the next one shows on the next visit). */
export async function ackMilestone(account: Account, key: MilestoneKey): Promise<boolean> {
  return accountTransaction(account.id, async (tx) => {
    const st = await tx.proGameState.findUnique({ where: { accountId: account.id }, select: { celebrate: true } });
    const q = readQueue(st?.celebrate);
    if (!q.includes(key)) return false;
    await tx.proGameState.update({ where: { accountId: account.id }, data: { celebrate: q.filter((k) => k !== key) } });
    return true;
  });
}

/** Pauses: "Estou de pausa" or hidden in Definições (M6). */
export async function gameSetPause(account: Account, on: boolean, kind: "pause" | "hidden", now = new Date()): Promise<"ok" | "limit"> {
  const today = dayIn(tzOf(account), now);
  const st = await ensureState(account.id, today, []);
  const pauses = readPauses(st.pauses);
  // R2-I5: at most 8 paused weeks in 12 months for "Estou de pausa" (hiding the game is always allowed).
  if (on && kind === "pause" && !pauseAllowed(pauses, now)) return "limit";
  await appDb().proGameState.update({ where: { accountId: account.id }, data: { pauses: togglePause(pauses, now, on, kind), ...(kind === "hidden" ? { hidden: on } : {}) } });
  // F2R2-I2: hiding the game mid-week is treated like leaving the league (ranked at the close with the XP of now).
  if (on && kind === "hidden") await freezeLeagueMember(account.id, now);
  return "ok";
}

/**
 * Leaving the league or hiding the game mid-week (F2-I2, F2R2-I2): the person stays in this week's league with the
 * league XP they had at that moment (frozen, out of everyone's view) and is ranked at the close; relegation applies.
 */
export async function freezeLeagueMember(accountId: string, now = new Date()) {
  const week = leagueWeek(now);
  const m = await appDb().proLeagueMember.findUnique({ where: { accountId_week: { accountId, week } } });
  if (!m || m.leftAt) return;
  const rows = await appDb().proGameDaily.findMany({ where: { accountId, day: { gte: week, lte: addDays(week, 6) } }, select: { day: true, leagueXp: true } });
  await appDb().proLeagueMember.updateMany({ where: { id: m.id, leftAt: null }, data: { leftAt: now, xp: leagueXp(rows, week) } });
}

export async function gameSetGoal(account: Account, goal: number) {
  const today = dayIn(tzOf(account), new Date());
  const st = await ensureState(account.id, today, []);
  const g = clampGoal(goal);
  await appDb().proGameState.update({ where: { accountId: account.id }, data: { weeklyGoal: g, goalHistory: withGoal(readGoalHistory(st.goalHistory), weekOf(today), g) } });
  return g;
}

export async function gameSetPrefs(account: Account, data: { sound?: boolean; reminderHour?: number | null }) {
  const today = dayIn(tzOf(account), new Date());
  await ensureState(account.id, today, []);
  await appDb().proGameState.update({ where: { accountId: account.id }, data: { ...data, ...(data.reminderHour !== undefined ? { reminderMisses: 0 } : {}) } });
}

/**
 * The daily reminder in the bell (I6): reads only the state row; at most one a day, from the chosen hour, only while
 * today's task is not done (`lastActiveDay`), never paused or hidden, stops after 3 days with no activity.
 */
export async function maybeSendReminder(account: Account, text: { title: string; lines: string[]; back?: { title: string; body: string } }, href: string, now = new Date()): Promise<boolean> {
  if (!(await gameSwitchOn(account))) return false;
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id }, select: { hidden: true, reminderHour: true, reminderDay: true, reminderMisses: true, lastActiveDay: true, pauses: true } });
  if (!st || st.hidden) return false;
  // R2-I5: a pause ends by itself after 4 weeks, with a friendly note in the bell (once: the claim closes it).
  const pauses = readPauses(st.pauses);
  const expired = expiredPause(pauses, now);
  if (expired) {
    const closedNow = await accountTransaction(account.id, async (tx) => {
      const cur = readPauses((await tx.proGameState.findUnique({ where: { accountId: account.id }, select: { pauses: true } }))?.pauses);
      const open = expiredPause(cur, now);
      if (!open) return null;
      await tx.proGameState.update({ where: { accountId: account.id }, data: { pauses: storedPauses(closeExpired(cur, now)) } });
      return open;
    });
    if (closedNow && text.back && (closedNow.kind ?? "pause") === "pause") {
      const { notify } = await import("@/lib/app/notifications");
      await notify(account.id, "STREAK", text.back.title, { body: text.back.body, href });
    }
  }
  if (st.reminderHour == null) return false;
  const tz = tzOf(account);
  const today = dayIn(tz, now);
  const hour = hourIn(tz, now);
  if (st.reminderDay === today || hour < st.reminderHour || st.lastActiveDay === today) return false;
  const d = reminderDecision({ today, hour, reminderHour: st.reminderHour, reminderDay: st.reminderDay as Day | null, misses: st.reminderMisses, lastActiveDay: st.lastActiveDay as Day | null, paused: pausedNow(pauses, now), hidden: st.hidden });
  if (!d.send) {
    if (d.misses !== st.reminderMisses) await appDb().proGameState.updateMany({ where: { accountId: account.id }, data: { reminderMisses: d.misses } });
    return false;
  }
  const claim = await appDb().proGameState.updateMany({ where: { accountId: account.id, reminderDay: st.reminderDay }, data: { reminderDay: today, reminderMisses: d.misses } });
  if (!claim.count) return false;
  const { notify } = await import("@/lib/app/notifications");
  await notify(account.id, "STREAK", text.title, { body: text.lines[reminderLine(today, text.lines.length)], href });
  return true;
}

/** Profile saved: "Perfil completo" when it reaches 100 % (only while the game is on). */
export async function gameProfileCheck(account: Account) {
  if (!(await gameSwitchOn(account))) return;
  const { loadProfile } = await import("@/lib/app/profile-load");
  if ((await loadProfile(account.id)).percent >= 100) await gameMilestone(account, ["profile-complete"]);
}
