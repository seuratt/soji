"use server";

import { revalidatePath } from "next/cache";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createApplication, moveApplication, undoMove, type ActionResult } from "./app-applications";
import { verifyUndo } from "@/lib/app/undo-token";
import { gameConfirmApply } from "@/lib/app/gamification/service";

/** APP-554 · "Sim, candidatei-me" upgrades the application the move just recorded to "confirmada" (same event). */
async function confirmForGame(appId: string, undo: string | undefined) {
  try {
    const { account, ent } = await currentAccess();
    if (!account || !undo) return;
    const u = verifyUndo<{ id: string; eventId: string }>(undo, "app-move", account.id);
    if (u && u.id === appId) await gameConfirmApply({ account, granted: ent.granted }, appId, u.eventId);
  } catch (e) {
    console.error("[game] confirm hook", e instanceof Error ? e.message : e);
  }
}

/** Which CV the person chose: one of their App versions, the imported file, or the CV on their device (none picked). */
export type CvChoiceKind = "version" | "file" | "device";

/**
 * "Candidatar" flow actions (APP-552). SOJI never submits an application: these only keep the board honest.
 * - `startApply`: the person opened the listing (or their e-mail) from the flow → the role is on the board ("Guardada",
 *   the existing stage that means "a candidatar"), with the CV they chose, and the time it was opened.
 * - `answerApplied`: "Já te candidataste?" → Sim moves it to Candidatada (undo token, `useUndoable`); Ainda não keeps it and
 *   leaves a task in Hoje 2 days later (`applyLaterAt`).
 * - `resolveApplyReminder`: the Hoje task's Candidatei-me / Já não quero (undoable), once per role.
 * Every action: signed in, the row belongs to the account (the same guard as the board's actions).
 */
type Err = Extract<ActionResult, { ok: false }>;

type Owned = { row: NonNullable<Awaited<ReturnType<ReturnType<typeof appDb>["proApplication"]["findFirst"]>>>; accountId: string } | { error: "signed_out" | "invalid" | "not_found" };
async function ownRow(id: string): Promise<Owned> {
  const { account } = await currentAccess();
  if (!account) return { error: "signed_out" as const };
  if (typeof id !== "string" || id.length > 40) return { error: "invalid" as const };
  const row = await appDb().proApplication.findFirst({ where: { id, accountId: account.id } });
  return row ? { row, accountId: account.id } : { error: "not_found" as const };
}

export async function startApply(input: { jobRef: string; cvKey: string | null }): Promise<{ ok: true; id: string; status: string; listingOpenedAt: string; cvVersionId: string | null; cvChoice: CvChoiceKind } | Err> {
  if (typeof input?.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  const cvKey = typeof input.cvKey === "string" && /^(v:[\w-]{1,40}|file)$/.test(input.cvKey) ? input.cvKey : null;
  const askedVersion = cvKey?.startsWith("v:") ? cvKey.slice(2) : null;
  // Same rules as "Guardar" (free plan limit, one row per role).
  const r = await createApplication({ jobSlug: input.jobRef, status: "SAVED", source: "SITE" });
  if (!r.ok) return r;
  const own = await ownRow(r.id ?? "");
  if ("error" in own) return { ok: false, error: own.error };
  // QA M11: "Já não quero" earlier and now Candidatar again → back to Guardada, so the question can be asked.
  let status = own.row.status;
  if (status === "WITHDRAWN") {
    const m = await moveApplication(own.row.id, "SAVED");
    if (!m.ok) return m as Err;
    status = "SAVED";
  }
  const at = new Date();
  // QA I3: the current choice always replaces the previous one. Only a version of this account is linked; the imported file
  // and "the CV on your device" are stored as the choice, with no version.
  const cv = askedVersion ? await appDb().cvVersion.findFirst({ where: { id: askedVersion, accountId: own.accountId }, select: { id: true } }) : null;
  const cvChoice: CvChoiceKind = cv ? "version" : cvKey === "file" ? "file" : "device";
  await appDb().proApplication.update({ where: { id: own.row.id }, data: { listingOpenedAt: at, cvVersionId: cv?.id ?? null, cvChoice } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: own.row.id, status, listingOpenedAt: at.toISOString(), cvVersionId: cv?.id ?? null, cvChoice };
}

export async function answerApplied(input: { id: string; applied: boolean }): Promise<{ ok: true; undo?: string } | Err> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  const at = new Date();
  // QA M14: two tabs answering at once → only the first claims the answer (optimistic check on the previous value).
  const claim = await appDb().proApplication.updateMany({
    where: { id: own.row.id, accountId: own.accountId, status: "SAVED", applyAskedAt: own.row.applyAskedAt },
    data: { applyAskedAt: at, ...(input.applied ? {} : { applyLaterAt: at }) },
  });
  if (!claim.count) return { ok: true };
  revalidatePath("/[locale]/app", "layout");
  // "Ainda não": keeps the stage; the Hoje reminder is due 2 days later.
  if (!input.applied) return { ok: true };
  const m = await moveApplication(own.row.id, "APPLIED");
  if (!m.ok) return m as Err;
  await confirmForGame(own.row.id, m.undo);
  return { ok: true, undo: m.undo };
}

/** Undo "Sim, candidatei-me" (or a Hoje reminder action): the move is undone; the question is not asked again. */
export async function undoApplyAnswer(input: { id: string; token: string; reminder?: boolean }): Promise<ActionResult> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  // QA M13: the token must be for this very row.
  const u = verifyUndo<{ id: string }>(input.token, "app-move", own.accountId);
  if (!u || u.id !== own.row.id) return { ok: false, error: "invalid" };
  const r = await undoMove(input.token);
  if (!r.ok) return r;
  if (input.reminder) await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyReminderDoneAt: null } });
  return { ok: true, id: own.row.id };
}

export async function resolveApplyReminder(input: { id: string; action: "applied" | "drop" }): Promise<{ ok: true; undo?: string } | Err> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  if (input.action !== "applied" && input.action !== "drop") return { ok: false, error: "invalid" };
  const claim = await appDb().proApplication.updateMany({ where: { id: own.row.id, accountId: own.accountId, applyReminderDoneAt: null }, data: { applyReminderDoneAt: new Date() } });
  if (!claim.count) return { ok: true };
  const m = await moveApplication(own.row.id, input.action === "applied" ? "APPLIED" : "WITHDRAWN");
  if (!m.ok) {
    await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyReminderDoneAt: null } });
    return m as Err;
  }
  if (input.action === "applied") await confirmForGame(own.row.id, m.undo);
  return { ok: true, undo: m.undo };
}
