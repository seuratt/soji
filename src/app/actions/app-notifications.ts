"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { listNotifications, markAllRead } from "@/lib/app/notifications";
import { appSettingsCached, maybeSendReminder } from "@/lib/app/gamification/service";
import { GAME_COPY } from "@/lib/app/copy-gamification";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";
import { appLocale, appPath } from "@/lib/app/copy";

export type BellItem = { id: string; kind: string; title: string; body: string | null; href: string | null; read: boolean; at: string };

/** Bell data for the signed-in account (APP-025). Notifications are the person's own; no plan check needed to read them. */
export async function getBell(): Promise<{ items: BellItem[]; unread: number } | null> {
  const { account } = await currentAccess();
  if (!account) return null;
  // APP-554 · the daily streak reminder lands in the bell (at most one a day, at the chosen hour). Never blocks the bell.
  {
    const l = appLocale(account.locale);
    // Avi fase 5: with avi_voice on, the reminder speaks as Avi (same rules, same rotation).
    const voice = (await appSettingsCached().catch(() => null))?.aviVoice ?? false;
    await maybeSendReminder(account, voice ? AVI_VOICE_COPY[l].reminder : GAME_COPY[l].reminder, appPath(l)).catch(() => false);
  }
  const { items, unread } = await listNotifications(account.id);
  return {
    unread,
    items: items.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, read: !!n.readAt, at: n.createdAt.toISOString() })),
  };
}

export async function readAllBell(): Promise<void> {
  const { account } = await currentAccess();
  if (account) await markAllRead(account.id);
}
