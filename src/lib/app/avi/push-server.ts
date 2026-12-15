import "server-only";
import webpush from "web-push";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { getAppSettings, type AppSettings } from "@/lib/app/settings";
import { gamificationOn } from "@/lib/app/gamification/gate";
import { dayIn, hourIn, pausedNow, readPauses } from "@/lib/app/gamification/engine";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";
import { lineOfDay, pushDecision } from "./push";

/**
 * Avi fase 5 · web push sender (docs/AVI_FASE5_VOZ.md). Nothing is sent unless the `avi_push` switch is on AND the three
 * VAPID variables are set on the server (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = "mailto:…" or https URL).
 * The private key only ever lives in the server environment; the public key goes to the browser to subscribe.
 */
export type Vapid = { publicKey: string; privateKey: string; subject: string };

export function vapidConfig(env: Record<string, string | undefined> = process.env): Vapid | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim(), privateKey = env.VAPID_PRIVATE_KEY?.trim(), subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject || !/^(mailto:|https:\/\/)/.test(subject)) return null;
  return { publicKey, privateKey, subject };
}

/** Push is usable for this account: switch on (or development) and VAPID keys present. */
export const pushReady = (s: Pick<AppSettings, "aviPush">) => (s.aviPush || process.env.NODE_ENV === "development") && !!vapidConfig();

/** Only real push-service endpoints are stored (https, known hosts' shape is not assumed: any https URL, bounded). */
export function validSub(v: unknown): { endpoint: string; p256dh: string; auth: string } | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = typeof o.endpoint === "string" ? o.endpoint : "", p256dh = typeof o.keys?.p256dh === "string" ? o.keys.p256dh : "", auth = typeof o.keys?.auth === "string" ? o.keys.auth : "";
  if (!/^https:\/\/[^\s/]+\/\S+$/.test(endpoint) || endpoint.length > 1000) return null;
  if (!/^[A-Za-z0-9_-]{40,200}$/.test(p256dh) || !/^[A-Za-z0-9_-]{8,100}$/.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

export type PushPayload = { title: string; body: string; href: string; tag: string };

/** Sends to every device of the account. 404/410 = subscription gone: removed. 3 other failures in a row: removed. */
export async function sendToAccount(accountId: string, payload: PushPayload, vapid = vapidConfig()): Promise<{ sent: number; removed: number }> {
  if (!vapid) return { sent: 0, removed: 0 };
  const subs = await appDb().appPushSub.findMany({ where: { accountId }, select: { id: true, endpoint: true, p256dh: true, auth: true, failCount: true } });
  let sent = 0, removed = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { vapidDetails: vapid, TTL: 6 * 3600, urgency: "normal", topic: payload.tag.slice(0, 32).replace(/[^A-Za-z0-9_-]/g, "") || undefined });
      sent++;
      await appDb().appPushSub.update({ where: { id: s.id }, data: { failCount: 0, lastOkAt: new Date() } });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410 || s.failCount >= 2) {
        await appDb().appPushSub.deleteMany({ where: { id: s.id } });
        removed++;
      } else await appDb().appPushSub.update({ where: { id: s.id }, data: { failCount: { increment: 1 } } });
    }
  }
  return { sent, removed };
}

/**
 * Hourly cron step: the daily reminder push, in Avi's voice. Only accounts with a device subscribed, the game on for them,
 * a reminder hour set, and pushDecision() true. "1 a day" is a unique ledger row (push_sent, ref = day) claimed before send.
 */
export async function runPushReminders(now = new Date(), limit = 500, settingsIn?: AppSettings): Promise<{ considered: number; sent: number; skipped: number }> {
  const s = settingsIn ?? (await getAppSettings());
  const out = { considered: 0, sent: 0, skipped: 0 };
  const vapid = vapidConfig();
  if (!s.enabled || !s.aviPush || !vapid) return out;
  const owners = await appDb().appPushSub.findMany({ distinct: ["accountId"], select: { accountId: true }, take: limit });
  for (const { accountId } of owners) {
    out.considered++;
    const acc = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { id: true, email: true, locale: true, timezone: true, deletedAt: true } });
    const st = await appDb().proGameState.findUnique({ where: { accountId }, select: { hidden: true, reminderHour: true, lastActiveDay: true, pauses: true } });
    if (!acc || acc.deletedAt || !st || !gamificationOn(s, acc, { query: null })) { out.skipped++; continue; }
    const tz = acc.timezone || "Europe/Lisbon";
    const today = dayIn(tz, now);
    const ok = pushDecision({ today, hour: hourIn(tz, now), reminderHour: st.reminderHour, lastActiveDay: st.lastActiveDay, paused: pausedNow(readPauses(st.pauses), now), hidden: st.hidden });
    if (!ok) { out.skipped++; continue; }
    const claim = await appDb().proGameEvent.createMany({ data: [{ accountId, kind: "push_sent", ref: today, day: today, xp: 0, tier: "meta" }], skipDuplicates: true });
    if (!claim.count) { out.skipped++; continue; }
    const l = appLocale(acc.locale);
    const t = AVI_VOICE_COPY[l].reminder;
    const r = await sendToAccount(accountId, { title: t.title, body: t.lines[lineOfDay(today, t.lines.length)]!, href: appPath(l), tag: "avi-daily" }, vapid);
    if (r.sent) out.sent++; else out.skipped++;
  }
  return out;
}
