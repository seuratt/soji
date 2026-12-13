"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { ACTIVITY_READY_MS, summarize, type ShellActivity } from "@/lib/app/shell-activity";

/** v3 dock and rings: the signed-in person's AI work of the last 24 hours (two small indexed reads). */
export async function getShellActivity(): Promise<ShellActivity | null> {
  const { account } = await currentAccess();
  if (!account) return null;
  const now = new Date();
  const since = new Date(now.getTime() - ACTIVITY_READY_MS);
  // Running rows can be older than a day (a long queue): read them by status, the rest by date.
  const where = (running: string[]) => ({ accountId: account.id, OR: [{ status: { in: running } }, { createdAt: { gte: since } }] });
  const [prep, cv] = await Promise.all([
    appDb().jobPrep.findMany({ where: where(["QUEUED", "RUNNING"]), select: { status: true, createdAt: true }, take: 50 }).catch(() => []),
    appDb().aiCvRequest.findMany({ where: where(["QUEUED", "CLAIMED"]), select: { status: true, createdAt: true }, take: 50 }).catch(() => []),
  ]);
  return { prep: summarize(prep, now), cv: summarize(cv, now) };
}
