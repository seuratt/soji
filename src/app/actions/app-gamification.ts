"use server";

import { revalidatePath } from "next/cache";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appPath, appLocale } from "@/lib/app/copy";
import { snoozeUntil } from "@/lib/app/applications";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { clampGoal, dayIn, readPauses, togglePause, type MilestoneKey } from "@/lib/app/gamification/engine";
import { claimMilestones, ensureState, gameSwitchOn, gameVisible, loadGame } from "@/lib/app/gamification/service";

/**
 * APP-554 · gamification actions. Every action: signed in, the game switch on for this account; writes also refuse
 * read-only accounts. Numbers always come from the server (`loadGame`); the browser only asks.
 */
type Err = { ok: false; error: "signed_out" | "off" | "forbidden" | "invalid" | "not_found" };

export type GameBar = { streak: number; todayDone: boolean; paused: boolean; freezes: number; xp: number; level: number };

/** Top bar: flame + XP, loaded after paint (no page waits for it). null when the game is off or hidden. */
export async function getGameBar(): Promise<GameBar | null> {
  const { account, ent } = await currentAccess();
  if (!account || !(await gameVisible(account))) return null;
  const { data } = await loadGame(account, ent, { base: appPath(appLocale(account.locale)) });
  return { streak: data.streak.days, todayDone: data.streak.todayDone, paused: data.streak.paused, freezes: data.streak.freezes, xp: data.xp.total, level: data.xp.level };
}

/** Milestones to celebrate now (Hoje and Progresso call it once after paint). The server decides and remembers. */
export async function claimGameMilestones(): Promise<MilestoneKey[]> {
  const { account, ent } = await currentAccess();
  if (!account || ent.readOnly || !(await gameVisible(account))) return [];
  try {
    const { reached, fresh } = await loadGame(account, ent, { full: true });
    return await claimMilestones(account, reached, fresh);
  } catch {
    return [];
  }
}

async function writer(): Promise<{ id: string; timezone: string } | Err> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (ent.readOnly) return { ok: false, error: "forbidden" };
  if (!(await gameSwitchOn(account))) return { ok: false, error: "off" };
  return { id: account.id, timezone: account.timezone || "Europe/Lisbon" };
}
const isErr = (x: object): x is Err => "ok" in x;

export async function setWeeklyGoal(goal: unknown): Promise<{ ok: true; goal: number } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof goal !== "number" || !Number.isFinite(goal)) return { ok: false, error: "invalid" };
  const g = clampGoal(goal);
  await ensureState(w.id, dayIn(w.timezone, new Date()));
  await appDb().proGameState.update({ where: { accountId: w.id }, data: { weeklyGoal: g } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, goal: g };
}

/** "Estou de pausa": freezes the streak and the goal until the person comes back. */
export async function setGamePause(on: unknown): Promise<{ ok: true; paused: boolean } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof on !== "boolean") return { ok: false, error: "invalid" };
  const today = dayIn(w.timezone, new Date());
  const { state } = await ensureState(w.id, today);
  await appDb().proGameState.update({ where: { accountId: w.id }, data: { pauses: togglePause(readPauses(state.pauses), today, on) } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, paused: on };
}

/** Definições › Progresso e metas. Hiding works even with the switch off (it is the person's own choice). */
export async function saveGamePrefs(input: { hidden?: unknown; sound?: unknown; reminderHour?: unknown }): Promise<{ ok: true } | Err> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (ent.readOnly) return { ok: false, error: "forbidden" };
  const data: { hidden?: boolean; sound?: boolean; reminderHour?: number | null; reminderMisses?: number } = {};
  if (input.hidden !== undefined) {
    if (typeof input.hidden !== "boolean") return { ok: false, error: "invalid" };
    data.hidden = input.hidden;
  }
  if (input.sound !== undefined) {
    if (typeof input.sound !== "boolean") return { ok: false, error: "invalid" };
    data.sound = input.sound;
  }
  if (input.reminderHour !== undefined) {
    const h = input.reminderHour;
    if (h !== null && (typeof h !== "number" || !Number.isInteger(h) || h < 0 || h > 23)) return { ok: false, error: "invalid" };
    data.reminderHour = h;
    // Choosing a time again starts the reminders again.
    data.reminderMisses = 0;
  }
  await ensureState(account.id, dayIn(account.timezone || "Europe/Lisbon", new Date()));
  await appDb().proGameState.update({ where: { accountId: account.id }, data });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}

type FollowUndo = { id: string; ref: string; remindAt: string | null; remindSentAt: string | null };

/**
 * "Fiz follow-up" on a Hoje follow-up task: a quality action for the week (ledger row, once per application per day)
 * and the "no reply" reminder moves 7 days on, like "remind me again". Undoable.
 */
export async function logFollowup(id: unknown): Promise<{ ok: true; undo: string } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof id !== "string" || id.length > 40) return { ok: false, error: "invalid" };
  const row = await appDb().proApplication.findFirst({ where: { id, accountId: w.id }, select: { id: true, status: true, remindAt: true, remindSentAt: true } });
  if (!row) return { ok: false, error: "not_found" };
  const day = dayIn(w.timezone, new Date());
  const ref = `${row.id}:${day}`;
  await appDb().$transaction([
    appDb().proGameEvent.createMany({ data: [{ accountId: w.id, kind: "followup", ref, day, xp: 25 }], skipDuplicates: true }),
    ...(row.status === "APPLIED" ? [appDb().proApplication.update({ where: { id: row.id }, data: { remindAt: snoozeUntil(new Date()), remindSentAt: null } })] : []),
  ]);
  revalidatePath("/[locale]/app", "layout");
  const undo = signUndo<FollowUndo>("game-followup", w.id, { id: row.id, ref, remindAt: row.remindAt?.toISOString() ?? null, remindSentAt: row.remindSentAt?.toISOString() ?? null });
  return { ok: true, undo };
}

export async function undoFollowup(token: unknown): Promise<{ ok: true } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof token !== "string") return { ok: false, error: "invalid" };
  const u = verifyUndo<FollowUndo>(token, "game-followup", w.id);
  if (!u) return { ok: false, error: "invalid" };
  const del = await appDb().proGameEvent.deleteMany({ where: { accountId: w.id, kind: "followup", ref: u.ref } });
  if (!del.count) return { ok: false, error: "invalid" };
  const d = (s: string | null) => (s ? new Date(s) : null);
  await appDb().proApplication.updateMany({ where: { id: u.id, accountId: w.id, status: "APPLIED" }, data: { remindAt: d(u.remindAt), remindSentAt: d(u.remindSentAt) } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}
