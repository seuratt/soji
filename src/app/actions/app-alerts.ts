"use server";

import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { ondaAFor } from "@/lib/app/onda-a-server";
import { freeAlertAllowed } from "@/lib/app/onda-a";

/** Job alert frequency (APP-081): DAILY / WEEKLY / OFF (owner 2026-11-13: no instant alerts; Pro gets a daily e-mail). Paid plans only (alerts are part of Pro; downgraded accounts get none). */
export async function setAlertFrequency(frequency: string): Promise<{ ok: boolean; error?: "signed_out" | "forbidden" | "invalid" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!["DAILY", "WEEKLY", "OFF"].includes(frequency)) return { ok: false, error: "invalid" };
  // Onda A (Pedro 2026-12-13): the free plan may turn on the weekly e-mail; daily stays Pro.
  if (!ent.can("alerts", "edit") && !(freeAlertAllowed(frequency) && (await ondaAFor(account)))) return { ok: false, error: "forbidden" };
  await appDb().jobAlertPref.upsert({ where: { accountId: account.id }, update: { frequency }, create: { accountId: account.id, frequency } });
  return { ok: true };
}
