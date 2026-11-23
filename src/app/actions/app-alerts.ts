"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";

/** Job alert frequency (APP-081): DAILY / WEEKLY / OFF (owner 2026-11-13: no instant alerts; Pro gets a daily e-mail). Paid plans only (alerts are part of Pro; downgraded accounts get none). */
export async function setAlertFrequency(frequency: string): Promise<{ ok: boolean; error?: "signed_out" | "forbidden" | "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("alerts", "edit")) return { ok: false, error: "forbidden" };
  if (!["DAILY", "WEEKLY", "OFF"].includes(frequency)) return { ok: false, error: "invalid" };
  await appDb().jobAlertPref.upsert({ where: { accountId: account.id }, update: { frequency }, create: { accountId: account.id, frequency } });
  return { ok: true };
}
