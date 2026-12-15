"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale } from "@/lib/app/copy";
import { getAppSettings } from "@/lib/app/settings";
import { gameSetPrefs } from "@/lib/app/gamification/service";
import { pushReady, validSub } from "@/lib/app/avi/push-server";

/** Default reminder hour when someone turns push on without having picked one (push follows the reminder hour). */
const DEFAULT_HOUR = 19;
/** A person rarely has more than a few browsers; keep the newest ones. */
const MAX_DEVICES = 5;

/**
 * Avi fase 5 · this browser's push subscription (docs/AVI_FASE5_VOZ.md). Stored only with the switch on and the VAPID keys
 * set; an endpoint already stored for another account moves to this one (the browser now belongs to whoever signed in).
 */
export async function savePushSub(sub: unknown): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account) return { ok: false };
  if (!pushReady(await getAppSettings())) return { ok: false };
  const s = validSub(sub);
  if (!s) return { ok: false };
  const locale = appLocale(account.locale);
  await appDb().appPushSub.upsert({ where: { endpoint: s.endpoint }, create: { accountId: account.id, ...s, locale }, update: { accountId: account.id, p256dh: s.p256dh, auth: s.auth, locale, failCount: 0 } });
  const extra = await appDb().appPushSub.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, skip: MAX_DEVICES, select: { id: true } });
  if (extra.length) await appDb().appPushSub.deleteMany({ where: { id: { in: extra.map((e) => e.id) } } });
  const st = await appDb().proGameState.findUnique({ where: { accountId: account.id }, select: { reminderHour: true } });
  if (st?.reminderHour == null) await gameSetPrefs(account, { reminderHour: DEFAULT_HOUR }).catch(() => {});
  return { ok: true };
}

/** Turn push off for this browser (the endpoint is the browser's own; only the signed-in account's row is removed). */
export async function removePushSub(endpoint: string): Promise<{ ok: boolean }> {
  const { account } = await currentAccess();
  if (!account || typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false };
  await appDb().appPushSub.deleteMany({ where: { accountId: account.id, endpoint } });
  return { ok: true };
}
