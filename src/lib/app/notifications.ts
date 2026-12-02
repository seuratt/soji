import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";

/** In-app notifications (bell, DS8, APP-025). Kinds are fixed so the UI can pick an icon. */
export const NOTIFICATION_KINDS = ["MM_READY", "REMINDER", "NEW_JOBS", "BILLING", "SYSTEM", "CV_AI_READY", "SUPPORT_REPLY", "JOB_PREP_READY", "STREAK"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Keep the table small: an account never has more than this many notifications (oldest go first). */
export const MAX_PER_ACCOUNT = 100;

export async function notify(accountId: string, kind: NotificationKind, title: string, opts: { body?: string; href?: string } = {}, db: Pick<Prisma.TransactionClient, "appNotification"> = appDb()) {
  await db.appNotification.create({
    data: { accountId, kind, title: title.slice(0, 200), body: opts.body?.slice(0, 500) ?? null, href: opts.href?.slice(0, 300) ?? null },
  });
  const extra = await db.appNotification.findMany({ where: { accountId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: MAX_PER_ACCOUNT, select: { id: true } });
  if (extra.length) await db.appNotification.deleteMany({ where: { id: { in: extra.map((e) => e.id) } } });
}

export async function listNotifications(accountId: string, take = 20) {
  const [items, unread] = await Promise.all([
    appDb().appNotification.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take }),
    appDb().appNotification.count({ where: { accountId, readAt: null } }),
  ]);
  return { items, unread };
}

export const markAllRead = (accountId: string) => appDb().appNotification.updateMany({ where: { accountId, readAt: null }, data: { readAt: new Date() } });
