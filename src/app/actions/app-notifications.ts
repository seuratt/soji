"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { listNotifications, markAllRead } from "@/lib/app/notifications";

export type BellItem = { id: string; kind: string; title: string; body: string | null; href: string | null; read: boolean; at: string };

/** Bell data for the signed-in account (APP-025). Notifications are the person's own; no plan check needed to read them. */
export async function getBell(): Promise<{ items: BellItem[]; unread: number } | null> {
  const { account } = await currentAccess();
  if (!account) return null;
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
