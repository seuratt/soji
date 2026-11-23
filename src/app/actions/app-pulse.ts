"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { requireFeature, AppAccessError } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { PAID, TASKS, isPulsePlatform, pulseWeek, type Paid, type Tasks } from "@/lib/app/pulse";

/** One closed answer per platform and week (spec 2026-11-18 §3). Paid plans only, pilot switch on. */
export async function savePulse(platform: string, hadTasks: string, paidOnTime: string): Promise<{ ok: boolean }> {
  if (!(await getAppSettings()).pulseEnabled) return { ok: false };
  if (!isPulsePlatform(platform) || !(TASKS as readonly string[]).includes(hadTasks) || !(PAID as readonly string[]).includes(paidOnTime)) return { ok: false };
  let accountId: string;
  try {
    accountId = (await requireFeature("finance", "edit")).account.id;
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false };
    throw e;
  }
  const week = pulseWeek(new Date());
  const data = { hadTasks: hadTasks as Tasks, paidOnTime: paidOnTime as Paid };
  await appDb().platformPulse.upsert({ where: { accountId_platform_week: { accountId, platform, week } }, update: data, create: { accountId, platform, week, ...data } });
  revalidatePath("/[locale]/app/platforms", "page");
  return { ok: true };
}
