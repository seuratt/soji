import { headers } from "next/headers";
import { appDb } from "@/lib/app/db";
import { getAppSettings, type AppSettings } from "@/lib/app/settings";
import { uiQueryFromPath, uiVersion } from "@/lib/app/ui-version";
import { loadProfile } from "@/lib/app/profile-load";
import { readUiTips, withCelebrated } from "@/lib/app/ui-tips";
import { updateUiTips } from "@/lib/app/ui-tips-store";
import { gameQueryFromPath, gamificationOn } from "./gate";
import {
  activeDays,
  addDays,
  chestOpen,
  clampGoal,
  creditWeeks,
  dayIn,
  deriveActions,
  fullWeek,
  hourIn,
  inPause,
  levelOf,
  MILESTONES,
  milestoneKey,
  missionProgress,
  missionsDone,
  missionsFor,
  pathNodes,
  readDays,
  readPauses,
  rejectionTip,
  reminderDecision,
  settleStreak,
  streakCalendar,
  streakOf,
  suggestedGoal,
  totalXp,
  weekOf,
  weekQuality,
  weeksInARow,
  type CalendarDay,
  type Day,
  type GameAction,
  type GameFacts,
  type MilestoneKey,
  type Mission,
  type PathNode,
  type RejectionStage,
} from "./engine";

/**
 * APP-554 · gamification on the server: who sees it, the facts read from the database, the daily settle (freezes,
 * goal weeks, best streak), measurement rows, the chest reward and the reminder. Every number the screens show comes
 * from here; nothing is trusted from the browser.
 */
type Account = { id: string; email: string; timezone: string; uiTips?: unknown };
type Ent = { paid: boolean; readOnly: boolean };

const ACTIVE = ["APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING"];
const DAY_MS = 86_400_000;

/** The switch for this request (v2 UI + `gamification` on/preview, dev `?game=` override). Not the person's own choice. */
export async function gameSwitchOn(account: { email?: string | null } | null, settings?: AppSettings): Promise<boolean> {
  if (!account) return false;
  const s = settings ?? (await getAppSettings());
  const path = (await headers()).get("x-app-path");
  if (uiVersion(s, account, { query: uiQueryFromPath(path) }) !== "v2") return false;
  return gamificationOn(s, account, { query: gameQueryFromPath(path) });
}

/** Switch on AND the person did not hide it in Definições. */
export async function gameVisible(account: Account | null): Promise<boolean> {
  if (!account || !(await gameSwitchOn(account))) return false;
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id }, select: { hidden: true } });
  return !st?.hidden;
}

type StateRow = NonNullable<Awaited<ReturnType<ReturnType<typeof appDb>["proGameState"]["findUnique"]>>>;

/** The account's state row; created on first use (started today, settled up to yesterday: nothing is judged backwards). */
export async function ensureState(accountId: string, today: Day): Promise<{ state: StateRow; fresh: boolean }> {
  const found = await appDb().proGameState.findUnique({ where: { accountId } });
  if (found) return { state: found, fresh: false };
  await appDb().proGameState.createMany({ data: [{ accountId, startedDay: today, settledDay: addDays(today, -1) }], skipDuplicates: true });
  return { state: (await appDb().proGameState.findUnique({ where: { accountId } }))!, fresh: true };
}

/** Everything read from the database for the engine. `full` adds what only Progresso and milestones need. */
async function readFacts(account: Account, now: Date, full: boolean) {
  const tz = account.timezone || "Europe/Lisbon";
  const day = (d: Date) => dayIn(tz, d);
  const [apps, ledger, cvs, sims, answers] = await Promise.all([
    appDb().proApplication.findMany({
      where: { accountId: account.id },
      select: { id: true, status: true, cvVersionId: true, cvChoice: true, applyAskedAt: true, applyLaterAt: true, applyReminderDoneAt: true, remindAt: true, appliedAt: true },
    }),
    appDb().proGameEvent.findMany({ where: { accountId: account.id, kind: { in: ["view", "followup", "missions"] } }, select: { kind: true, ref: true, day: true } }),
    appDb().cvVersion.findMany({ where: { accountId: account.id }, select: { createdAt: true, updatedAt: true } }),
    appDb().interviewSim.findMany({ where: { accountId: account.id, status: "DONE" }, select: { id: true, doneAt: true, createdAt: true } }),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { goal: true, goalMain: true, startWhen: true } }),
  ]);
  const events: GameFacts["events"] = [];
  const ids = apps.map((a) => a.id);
  for (let i = 0; i < ids.length; i += 500) {
    const rows = await appDb().proApplicationEvent.findMany({ where: { applicationId: { in: ids.slice(i, i + 500) } }, select: { id: true, applicationId: true, from: true, to: true, at: true } });
    for (const e of rows) events.push({ id: e.id, applicationId: e.applicationId, from: e.from, to: e.to, day: day(e.at), at: e.at.getTime() });
  }
  const facts: GameFacts = {
    apps: apps.map((a) => ({ id: a.id, cvLinked: !!a.cvVersionId || a.cvChoice === "file", confirmed: (!!a.applyAskedAt && !a.applyLaterAt) || !!a.applyReminderDoneAt })),
    events,
    views: ledger.filter((r) => r.kind === "view").map((r) => ({ ref: r.ref, day: r.day })),
    followups: ledger.filter((r) => r.kind === "followup").map((r) => ({ ref: r.ref, day: r.day })),
    cvDays: cvs.flatMap((c) => [day(c.createdAt), day(c.updatedAt)]),
    interviewPreps: sims.map((s) => ({ id: s.id, day: day(s.doneAt ?? s.createdAt) })),
  };
  const missionDays = ledger.filter((r) => r.kind === "missions").map((r) => r.day);
  const today = day(now);
  const followupsDue = apps.some((a) => a.status === "APPLIED" && (a.remindAt ? a.remindAt.getTime() <= now.getTime() + 2 * DAY_MS : !!a.appliedAt && now.getTime() - a.appliedAt.getTime() >= 7 * DAY_MS));
  const hasActive = apps.some((a) => ACTIVE.includes(a.status));
  const extra = full
    ? await Promise.all([loadProfile(account.id).then((p) => p.percent).catch(() => 0), appDb().finEntry.findFirst({ where: { accountId: account.id, kind: "INCOME", status: "PAID" }, select: { id: true } })])
    : null;
  return {
    tz,
    today,
    facts,
    missionDays,
    followupsDue,
    hasActive,
    suggestion: suggestedGoal(answers?.goalMain ?? answers?.goal ?? null, answers?.startWhen ?? null),
    profilePercent: extra ? extra[0] : null,
    paidIncome: extra ? !!extra[1] : null,
  };
}

export type GameData = {
  today: Day;
  streak: { days: number; todayDone: boolean; best: number; freezes: number; paused: boolean };
  xp: { total: number; level: number; from: number; to: number; progress: number };
  week: { goal: number; chosen: boolean; suggested: number; done: number; met: boolean; earnedFreeze: boolean };
  missions: { items: (Mission & { href: string })[]; done: number; chest: boolean; chestDays: number; fullWeek: boolean };
  prefs: { sound: boolean; reminderHour: number | null; hidden: boolean };
  /** A rejection logged in the last 3 days: the consoling card with the tip that fits the pattern. */
  rejection: { tip: RejectionStage | "general" } | null;
  /** Progresso only (`full`). */
  path?: PathNode[];
  calendar?: CalendarDay[][];
  milestones?: { key: MilestoneKey; reached: boolean }[];
  /** Welcome card the first days (the mascot waves). */
  fresh: boolean;
};

type Loaded = { data: GameData; reached: Set<MilestoneKey>; fresh: boolean; actions: GameAction[] };

/**
 * Loads and settles the account's game. `full` also reads the profile and payments (Progresso, milestones).
 * Side effects (idempotent): the state row, the settle (freezes spent, goal weeks credited, best streak), the
 * measurement rows (active day, missions, freeze used, goal met) and, behind its switch, the chest reward.
 */
export async function loadGame(account: Account, ent: Ent, opts: { now?: Date; full?: boolean; settings?: AppSettings; base?: string } = {}): Promise<Loaded> {
  const now = opts.now ?? new Date();
  const full = opts.full ?? false;
  const f = await readFacts(account, now, full);
  const { today } = f;
  const { state: first, fresh } = await ensureState(account.id, today);
  const actions = deriveActions(f.facts);
  const active = activeDays(actions);
  const yesterday = addDays(today, -1);

  // Settle, optimistic on `settledDay` (two loads at once never spend a freeze twice).
  let state = first;
  for (let attempt = 0; attempt < 2; attempt++) {
    const pauses = readPauses(state.pauses);
    const frozen = new Set(readDays(state.frozenDays));
    const credited = readDays(state.goalWeeks);
    const goal = state.weeklyGoal ?? f.suggestion;
    // Paused weeks are never judged; a week met while paused still counts.
    const credit = creditWeeks({ today, actions, goal, credited, startedDay: state.startedDay, freezes: state.freezes });
    const settled = settleStreak({ settled: state.settledDay ?? yesterday, yesterday, active, frozen, pauses, freezes: credit.freezes });
    const streak = streakOf(today, active, new Set([...frozen, ...settled.frozenNow]), pauses);
    const best = Math.max(state.bestStreak, streak.days);
    const changed = settled.settled !== state.settledDay || settled.frozenNow.length > 0 || credit.weeks.length > 0 || settled.freezes !== state.freezes || best !== state.bestStreak;
    if (!changed) break;
    const r = await appDb().proGameState.updateMany({
      where: { accountId: account.id, settledDay: state.settledDay, freezes: state.freezes },
      data: {
        settledDay: settled.settled,
        freezes: settled.freezes,
        frozenDays: [...frozen, ...settled.frozenNow].slice(-60),
        goalWeeks: [...credited, ...credit.weeks].slice(-60),
        bestStreak: best,
      },
    });
    if (r.count) {
      const rows = [
        ...settled.frozenNow.map((d) => ({ kind: "freeze_used", ref: d, day: d })),
        ...credit.weeks.map((w) => ({ kind: "goal_met", ref: w, day: today })),
      ];
      if (rows.length) await appDb().proGameEvent.createMany({ data: rows.map((x) => ({ accountId: account.id, ...x })), skipDuplicates: true });
      state = (await appDb().proGameState.findUnique({ where: { accountId: account.id } }))!;
      break;
    }
    state = (await appDb().proGameState.findUnique({ where: { accountId: account.id } }))!;
  }

  const pauses = readPauses(state.pauses);
  const paused = inPause(pauses, today);
  const frozen = new Set(readDays(state.frozenDays));
  const streak = streakOf(today, active, frozen, pauses);
  const goal = clampGoal(state.weeklyGoal ?? f.suggestion);
  const week = weekOf(today);
  const done = weekQuality(actions, week);
  const goalWeeks = readDays(state.goalWeeks);

  // Missions of today and the chest.
  const kinds = missionsFor(today, { followupsDue: f.followupsDue, hasActive: f.hasActive });
  const items = missionProgress(kinds, actions, today);
  const chest = chestOpen(items);
  const chestDays = new Set([...f.missionDays.filter((d) => d >= week), ...(chest ? [today] : [])]).size;
  const isFullWeek = fullWeek(done >= goal, chestDays);

  // Measurement rows (idempotent): today active, missions completed.
  const rows: { kind: string; ref: string; day: Day }[] = [];
  if (active.has(today)) rows.push({ kind: "active_day", ref: today, day: today });
  if (active.has(yesterday)) rows.push({ kind: "active_day", ref: yesterday, day: yesterday });
  if (chest) rows.push({ kind: "missions", ref: today, day: today });
  if (rows.length) await appDb().proGameEvent.createMany({ data: rows.map((x) => ({ accountId: account.id, ...x })), skipDuplicates: true }).catch(() => undefined);

  if (isFullWeek && state.chestWeek !== week) await grantChestReward(account.id, week, today, ent, opts.settings).catch(() => undefined);

  // Rejections: the consoling card for 3 days after one, with the tip from the pattern.
  const rejections = f.facts.events.filter((e) => e.to === "REJECTED");
  const recent = rejections.some((e) => e.day >= addDays(today, -2));

  const reached = new Set<MilestoneKey>();
  if (actions.some((a) => a.kind.startsWith("apply_"))) reached.add("first-application");
  if (actions.some((a) => a.kind === "interview")) reached.add("first-interview");
  if (actions.some((a) => a.kind === "offer")) reached.add("first-offer");
  if (weeksInARow(goalWeeks) >= 4) reached.add("weeks-4");
  if (f.profilePercent != null && f.profilePercent >= 100) reached.add("profile-complete");
  if (f.paidIncome) reached.add("first-payment");

  const lv = levelOf(totalXp(actions));
  const base = opts.base ?? "/pt/app";
  const href = (k: Mission["kind"]) => (k === "cv" ? `${base}/cv` : k === "followup" || k === "status" ? `${base}/applications` : `${base}/jobs`);
  const data: GameData = {
    today,
    streak: { days: streak.days, todayDone: streak.todayDone, best: Math.max(state.bestStreak, streak.days), freezes: state.freezes, paused },
    xp: { total: totalXp(actions), ...lv },
    week: { goal, chosen: state.weeklyGoal != null, suggested: clampGoal(f.suggestion), done, met: done >= goal, earnedFreeze: goalWeeks.includes(week) },
    missions: { items: items.map((m) => ({ ...m, href: href(m.kind) })), done: missionsDone(items), chest, chestDays, fullWeek: isFullWeek },
    prefs: { sound: state.sound, reminderHour: state.reminderHour, hidden: state.hidden },
    rejection: recent ? { tip: rejectionTip(rejections) } : null,
    fresh: !!state.startedDay && state.startedDay >= addDays(today, -2),
  };
  if (full) {
    data.path = pathNodes(reached);
    data.calendar = streakCalendar(today, 5, active, frozen, pauses, state.startedDay);
    data.milestones = MILESTONES.map((key) => ({ key, reached: reached.has(key) }));
  }
  return { data, reached, fresh, actions };
}

/**
 * The full-week chest: 1 extra AI preparation, at most once a week, logged, paid plans only, and only with its own
 * switch on (`gamification_chest_reward`, off by default while billing and AI are not live). The claim is optimistic on
 * `chestWeek`, so two loads never grant twice; the credit is a ProCredit row (kind JOB_PREP, ref game:<week>).
 */
export async function grantChestReward(accountId: string, week: Day, today: Day, ent: Ent, settings?: AppSettings): Promise<boolean> {
  const s = settings ?? (await getAppSettings());
  if (!s.gamificationChestReward || !ent.paid || ent.readOnly) return false;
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

/**
 * Milestones to celebrate now (decided here, never in the browser): reached and not in `uiTips.celebrated`. The first
 * time the game loads for an account, milestones already reached are stored silently (no confetti for old news).
 * A first offer already celebrated by APP-535 (`offer:<id>`) is stored silently too. At most one plays per call.
 */
export async function claimMilestones(account: Account, reached: Set<MilestoneKey>, fresh: boolean): Promise<MilestoneKey[]> {
  const stored = readUiTips(account.uiTips);
  const pending = MILESTONES.filter((m) => reached.has(m) && !stored.celebrated.includes(milestoneKey(m)));
  if (!pending.length) return [];
  const silent = new Set<MilestoneKey>(fresh ? pending : []);
  if (stored.celebrated.some((k) => k.startsWith("offer:"))) silent.add("first-offer");
  let play: MilestoneKey[] = [];
  await updateUiTips(account.id, (t) => {
    play = [];
    let next = t;
    for (const m of pending) {
      if (t.celebrated.includes(milestoneKey(m))) continue;
      next = withCelebrated(next, milestoneKey(m));
      if (!silent.has(m)) play.push(m);
    }
    return next;
  });
  return play.slice(-1);
}

/** Records a role seen in the job panel (one row per role per day, idempotent). Only while the game is visible. */
export async function recordJobView(account: Account, slug: string, now = new Date()) {
  if (typeof slug !== "string" || !slug || !(await gameVisible(account))) return;
  const day = dayIn(account.timezone || "Europe/Lisbon", now);
  await appDb().proGameEvent.createMany({ data: [{ accountId: account.id, kind: "view", ref: `${day}:${slug}`.slice(0, 191), day, xp: 2 }], skipDuplicates: true });
}

/**
 * The daily reminder in the bell (no e-mail, no push this round): at most one a day, at the chosen hour, only while
 * today's task is not done; stops after 3 days with no activity; light humour, never guilt. Called by the bell.
 */
export async function maybeSendReminder(account: Account, text: { title: string; lines: string[] }, href: string, now = new Date()): Promise<boolean> {
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id } });
  if (!st || st.hidden || st.reminderHour == null) return false;
  const tz = account.timezone || "Europe/Lisbon";
  const today = dayIn(tz, now);
  const hour = hourIn(tz, now);
  if (st.reminderDay === today || hour < st.reminderHour) return false;
  if (!(await gameSwitchOn(account))) return false;
  const f = await readFacts(account, now, false);
  const active = activeDays(deriveActions(f.facts));
  const d = reminderDecision({ today, hour, reminderHour: st.reminderHour, reminderDay: st.reminderDay as Day | null, misses: st.reminderMisses, active, paused: inPause(readPauses(st.pauses), today), hidden: st.hidden });
  if (!d.send) {
    if (d.misses !== st.reminderMisses) await appDb().proGameState.updateMany({ where: { accountId: account.id }, data: { reminderMisses: d.misses } });
    return false;
  }
  // Claim the day first: two bells polling at once send one reminder.
  const claim = await appDb().proGameState.updateMany({ where: { accountId: account.id, reminderDay: st.reminderDay }, data: { reminderDay: today, reminderMisses: d.misses } });
  if (!claim.count) return false;
  const { notify } = await import("@/lib/app/notifications");
  const { reminderLine } = await import("./engine");
  await notify(account.id, "STREAK", text.title, { body: text.lines[reminderLine(today, text.lines.length)], href });
  return true;
}
