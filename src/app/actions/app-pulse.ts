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
  let timeZone: string | null = null;
  try {
    const a = (await requireFeature("finance", "edit")).account;
    accountId = a.id;
    timeZone = a.timezone;
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false };
    throw e;
  }
  // APP-528 QA M3: the account's local week.
  const week = pulseWeek(new Date(), timeZone);
  const data = { hadTasks: hadTasks as Tasks, paidOnTime: paidOnTime as Paid };
  await appDb().platformPulse.upsert({ where: { accountId_platform_week: { accountId, platform, week } }, update: data, create: { accountId, platform, week, ...data } });
  revalidatePath("/[locale]/app/platforms", "page");
  return { ok: true };
}

/**
 * APP-528 (QA I2, M2): the v2 dialog sends the platforms the person answered in one call, saved together (one
 * transaction: all or nothing). Platforms skipped with "Não uso esta plataforma" are simply not sent, so nothing is stored
 * for them. At least one answer; every row is validated like savePulse.
 */
export async function savePulseBatch(answers: { platform: string; hadTasks: string; paidOnTime: string }[]): Promise<{ ok: boolean }> {
  if (!(await getAppSettings()).pulseEnabled) return { ok: false };
  if (!Array.isArray(answers) || answers.length === 0 || answers.length > 10) return { ok: false };
  const seen = new Set<string>();
  for (const x of answers) {
    if (!x || !isPulsePlatform(x.platform) || seen.has(x.platform) || !(TASKS as readonly string[]).includes(x.hadTasks) || !(PAID as readonly string[]).includes(x.paidOnTime)) return { ok: false };
    seen.add(x.platform);
  }
  let account: { id: string; timezone: string | null };
  try {
    account = (await requireFeature("finance", "edit")).account;
  } catch (e) {
    if (e instanceof AppAccessError) return { ok: false };
    throw e;
  }
  const week = pulseWeek(new Date(), account.timezone);
  await appDb().$transaction(
    answers.map((x) => {
      const data = { hadTasks: x.hadTasks as Tasks, paidOnTime: x.paidOnTime as Paid };
      return appDb().platformPulse.upsert({ where: { accountId_platform_week: { accountId: account.id, platform: x.platform, week } }, update: data, create: { accountId: account.id, platform: x.platform, week, ...data } });
    }),
  );
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}
