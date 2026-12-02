"use server";

import { revalidatePath } from "next/cache";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { snoozeUntil } from "@/lib/app/applications";
import { signUndo, verifyUndo } from "@/lib/app/undo-token";
import { dayIn, XP_RULES, type MilestoneKey } from "@/lib/app/gamification/engine";
import { ackMilestone, followupEligible, followupQuality, gameRecord, gameRevoke, gameSetGoal, gameSetPause, gameSetPrefs, gameSwitchOn, peekMilestone } from "@/lib/app/gamification/service";
import { isMilestone } from "@/lib/app/gamification/engine";
import { ensureInviteCode, invitesOn, joinLeague, leaveLeague } from "@/lib/app/gamification/phase2-service";
import { senderIp } from "@/lib/academy/session";

/**
 * APP-554 · gamification actions. Every action: signed in and the game switch on for this account (M2: nothing is
 * written with the switch off); writes also refuse read-only accounts. Numbers always come from the server.
 */
type Err = { ok: false; error: "signed_out" | "off" | "forbidden" | "invalid" | "not_found" | "not_due" | "pause_limit" };

async function writer() {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" } as Err;
  if (ent.readOnly) return { ok: false, error: "forbidden" } as Err;
  if (!(await gameSwitchOn(account))) return { ok: false, error: "off" } as Err;
  return { account, ent };
}
const isErr = (x: object): x is Err => "ok" in x;
const refresh = () => revalidatePath("/[locale]/app", "layout");

/** The next milestone to celebrate (M4: one per visit). It stays queued until the dialog is acknowledged (R2-M4). */
export async function claimGameMilestone(): Promise<MilestoneKey | null> {
  const { account, ent } = await currentAccess();
  if (!account || ent.readOnly || !(await gameSwitchOn(account))) return null;
  try {
    return await peekMilestone(account);
  } catch {
    return null;
  }
}

/** The milestone dialog was closed (Continuar, the action, Esc or ✕): it leaves the queue. */
export async function ackGameMilestone(key: unknown): Promise<{ ok: boolean }> {
  const { account, ent } = await currentAccess();
  if (!account || ent.readOnly || !isMilestone(key) || !(await gameSwitchOn(account))) return { ok: false };
  return { ok: await ackMilestone(account, key).catch(() => false) };
}

export async function setWeeklyGoal(goal: unknown): Promise<{ ok: true; goal: number } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof goal !== "number" || !Number.isFinite(goal)) return { ok: false, error: "invalid" };
  const g = await gameSetGoal(w.account, goal);
  refresh();
  return { ok: true, goal: g };
}

/** "Estou de pausa": a day counts as paused only when the pause covered the whole local day (I7). */
export async function setGamePause(on: unknown): Promise<{ ok: true; paused: boolean } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof on !== "boolean") return { ok: false, error: "invalid" };
  if ((await gameSetPause(w.account, on, "pause")) === "limit") return { ok: false, error: "pause_limit" };
  refresh();
  return { ok: true, paused: on };
}

/** Definições › Progresso e metas. Hiding counts as a pause (M6). Only while the switch is on (M2). */
export async function saveGamePrefs(input: { hidden?: unknown; sound?: unknown; reminderHour?: unknown }): Promise<{ ok: true } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (input.hidden !== undefined && typeof input.hidden !== "boolean") return { ok: false, error: "invalid" };
  if (input.sound !== undefined && typeof input.sound !== "boolean") return { ok: false, error: "invalid" };
  const h = input.reminderHour;
  if (h !== undefined && h !== null && (typeof h !== "number" || !Number.isInteger(h) || h < 0 || h > 23)) return { ok: false, error: "invalid" };
  if (typeof input.hidden === "boolean") await gameSetPause(w.account, input.hidden, "hidden");
  const prefs: { sound?: boolean; reminderHour?: number | null } = {};
  if (typeof input.sound === "boolean") prefs.sound = input.sound;
  if (h !== undefined) prefs.reminderHour = h as number | null;
  if (Object.keys(prefs).length) await gameSetPrefs(w.account, prefs);
  refresh();
  return { ok: true };
}

type FollowUndo = { id: string; ref: string; remindAt: string | null; remindSentAt: string | null };

/**
 * "Fiz follow-up" (I3): only on Candidatada / Sem resposta, 5+ days after applying, at most once per application in
 * 7 days. A quality action for the week; the "no reply" reminder moves 7 days on. Undoable.
 */
export async function logFollowup(id: unknown): Promise<{ ok: true; undo: string } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof id !== "string" || id.length > 40) return { ok: false, error: "invalid" };
  const row = await appDb().proApplication.findFirst({ where: { id, accountId: w.account.id }, select: { id: true, status: true, appliedAt: true, remindAt: true, remindSentAt: true } });
  if (!row) return { ok: false, error: "not_found" };
  if (!(await followupEligible(w.account, row))) return { ok: false, error: "not_due" };
  const day = dayIn(w.account.timezone || "Europe/Lisbon", new Date());
  const ref = `${row.id}:${day}`;
  // R2-I3: XP and the goal only on an application confirmed as applied here; imported history still counts as activity.
  const q = await followupQuality(w.account.id, row.id);
  if (!(await gameRecord({ kind: "followup", ref, xp: q ? XP_RULES.followup.xp : 0, quality: q ? 1 : 0 }, { account: w.account, granted: w.ent.granted }))) return { ok: false, error: "not_due" };
  if (row.status === "APPLIED") await appDb().proApplication.update({ where: { id: row.id }, data: { remindAt: snoozeUntil(new Date()), remindSentAt: null } });
  refresh();
  const undo = signUndo<FollowUndo>("game-followup", w.account.id, { id: row.id, ref, remindAt: row.remindAt?.toISOString() ?? null, remindSentAt: row.remindSentAt?.toISOString() ?? null });
  return { ok: true, undo };
}

export async function undoFollowup(token: unknown): Promise<{ ok: true } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  if (typeof token !== "string") return { ok: false, error: "invalid" };
  const u = verifyUndo<FollowUndo>(token, "game-followup", w.account.id);
  if (!u) return { ok: false, error: "invalid" };
  if (!(await gameRevoke(w.account.id, "followup", u.ref))) return { ok: false, error: "invalid" };
  const d = (s: string | null) => (s ? new Date(s) : null);
  await appDb().proApplication.updateMany({ where: { id: u.id, accountId: w.account.id, status: "APPLIED" }, data: { remindAt: d(u.remindAt), remindSentAt: d(u.remindSentAt) } });
  refresh();
  return { ok: true };
}

// ── APP-554 phase 2 ─────────────────────────────────────────────────────────────────────────────────────────────

/** Progresso › Liga › "Entrar" (opt-in). */
export async function joinGameLeague(): Promise<{ ok: true } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  await joinLeague(w.account);
  refresh();
  return { ok: true };
}

/** Progresso › Liga › "Sair": out at once, nothing left visible to others. */
export async function leaveGameLeague(): Promise<{ ok: true } | Err> {
  const w = await writer();
  if (isErr(w)) return w;
  await leaveLeague(w.account);
  refresh();
  return { ok: true };
}

/** Invite panel: creates (once) the invite code and remembers the inviter's hashed IP/device for the same-person check. */
export async function createInviteLink(device: unknown): Promise<{ ok: true; code: string } | Err | { ok: false; error: "off" }> {
  const w = await writer();
  if (isErr(w)) return w;
  if (!(await invitesOn())) return { ok: false, error: "off" };
  const dev = typeof device === "string" && /^[a-z0-9-]{8,64}$/i.test(device) ? device : null;
  const code = await ensureInviteCode(w.account.id, { ip: await senderIp().catch(() => null), device: dev });
  refresh();
  return { ok: true, code };
}
