"use server";

import { revalidatePath } from "next/cache";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { createApplication, moveApplication, undoMove, type ActionResult } from "./app-applications";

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

export async function startApply(input: { jobRef: string; cvKey: string | null }): Promise<{ ok: true; id: string; status: string; listingOpenedAt: string } | Err> {
  if (typeof input?.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  const cvKey = typeof input.cvKey === "string" && /^(v:[\w-]{1,40}|file)$/.test(input.cvKey) ? input.cvKey : null;
  const cvVersionId = cvKey?.startsWith("v:") ? cvKey.slice(2) : null;
  // Same rules as "Guardar" (free plan limit, one row per role, ownership of the CV version).
  const r = await createApplication({ jobSlug: input.jobRef, status: "SAVED", source: "SITE", cvVersionId });
  if (!r.ok) return r;
  const own = await ownRow(r.id ?? "");
  if ("error" in own) return { ok: false, error: own.error };
  const at = new Date();
  // The chosen CV is linked (an existing row keeps a CV only when none was chosen now); the imported file is not a version.
  const cv = cvVersionId ? await appDb().cvVersion.findFirst({ where: { id: cvVersionId, accountId: own.accountId }, select: { id: true } }) : null;
  await appDb().proApplication.update({ where: { id: own.row.id }, data: { listingOpenedAt: at, ...(cv ? { cvVersionId: cv.id } : {}) } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: own.row.id, status: own.row.status, listingOpenedAt: at.toISOString() };
}

export async function answerApplied(input: { id: string; applied: boolean }): Promise<{ ok: true; undo?: string } | Err> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  const at = new Date();
  if (!input.applied) {
    // "Ainda não": keep the stage; the Hoje reminder is due 2 days later (once per role, applyReminderDoneAt).
    await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyAskedAt: at, applyLaterAt: at } });
    revalidatePath("/[locale]/app", "layout");
    return { ok: true };
  }
  const m = await moveApplication(own.row.id, "APPLIED");
  if (!m.ok) return m as Err;
  await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyAskedAt: at } });
  return { ok: true, undo: m.undo };
}

/** Undo "Sim, candidatei-me" (or a Hoje reminder action): the move is undone; the question is not asked again. */
export async function undoApplyAnswer(input: { id: string; token: string; reminder?: boolean }): Promise<ActionResult> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  const r = await undoMove(input.token);
  if (!r.ok) return r;
  if (input.reminder) await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyReminderDoneAt: null } });
  return { ok: true, id: own.row.id };
}

export async function resolveApplyReminder(input: { id: string; action: "applied" | "drop" }): Promise<{ ok: true; undo?: string } | Err> {
  const own = await ownRow(input?.id);
  if ("error" in own) return { ok: false, error: own.error };
  if (input.action !== "applied" && input.action !== "drop") return { ok: false, error: "invalid" };
  const m = await moveApplication(own.row.id, input.action === "applied" ? "APPLIED" : "WITHDRAWN");
  if (!m.ok) return m as Err;
  await appDb().proApplication.update({ where: { id: own.row.id }, data: { applyReminderDoneAt: new Date() } });
  return { ok: true, undo: m.undo };
}
