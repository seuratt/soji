import type { Prisma } from "@prisma/client";
import { appDb, stripeTransaction, usingAppPostgres } from "./db";
import { prisma } from "@/lib/prisma";
import { retainsOperationalSeat } from "@/lib/pro/window";
import { WEBHOOK_GRACE_MS } from "./entitlements";
import { parseAppSettings } from "./settings";

export type SeatDb = Pick<Prisma.TransactionClient, "academyLearner" | "proWaitlist" | "appInvitation">;
type SeatAccount = {
  id: string; email: string; plan: string; trialEndsAt: Date | null;
  currentPeriodEnd: Date | null; founderWindowEndsAt: Date | null;
  checkoutRef: string | null; proGrantEndsAt: Date | null;
};
const paidPlans = ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"];

export async function occupiedSeats(db: SeatDb, now: Date, noticesOn: boolean) {
  const accounts = await db.academyLearner.findMany({
    where: { deletedAt: null, OR: [{ plan: { in: ["TRIAL", ...paidPlans] } }, { checkoutRef: { not: null } }, { proGrantEndsAt: { gt: now } }] },
    select: { id: true, email: true, plan: true, trialEndsAt: true, currentPeriodEnd: true, founderWindowEndsAt: true, checkoutRef: true, proGrantEndsAt: true },
  });
  const reserved = new Set(accounts.filter((a) => usesSeat(a, now)).map((a) => a.id));
  // APP-136: an invitation that offers PRO holds one seat until its original limit; the same person is never counted twice.
  const offers = await db.appInvitation.findMany({
    where: { grantState: "OFFERED", acceptedAt: null, grantUntil: { gt: now } }, select: { id: true, accountId: true },
  });
  for (const o of offers) reserved.add(o.accountId ?? `invite:${o.id}`);
  if (!noticesOn) return reserved;
  const expired = accounts.filter((a) => !reserved.has(a.id) && a.plan === "TRIAL" && a.trialEndsAt &&
    (!a.founderWindowEndsAt || a.founderWindowEndsAt > now));
  if (!expired.length) return reserved;
  const rows = await db.proWaitlist.findMany({
    where: { confirmedAt: { not: null }, OR: [{ accountId: { in: expired.map((a) => a.id) } }, { email: { in: expired.map((a) => a.email) } }] },
    select: { accountId: true, email: true, wave: true, confirmedAt: true, forfeitedAt: true },
  });
  const byAccount = new Map(rows.filter((r) => r.accountId).map((r) => [r.accountId, r]));
  const byEmail = new Map(rows.filter((r) => !r.accountId).map((r) => [r.email.toLowerCase(), r]));
  for (const a of expired) {
    const row = byAccount.get(a.id) ?? byEmail.get(a.email.trim().toLowerCase());
    if (retainsOperationalSeat(row, a.trialEndsAt!.getTime())) reserved.add(a.id);
  }
  return reserved;
}

function usesSeat(a: SeatAccount, now: Date) {
  if (a.checkoutRef) return true;
  if (a.proGrantEndsAt && a.proGrantEndsAt > now) return true;
  if (a.plan === "TRIAL") return !a.trialEndsAt || a.trialEndsAt > now;
  return paidPlans.includes(a.plan) && (!a.currentPeriodEnd || a.currentPeriodEnd.getTime() + WEBHOOK_GRACE_MS >= now.getTime());
}

const SEAT_KEYS = ["app_seat_cap", "app_signup_open", "app_trial_emails_enabled"];

/**
 * Takes the admission lock inside an open App transaction (ReadCommitted, so reads after the lock see every committed seat).
 * PostgreSQL: transaction advisory lock. MySQL: the app_admission_lock settings row. Both are released at commit or rollback.
 */
export async function lockAdmission(tx: Prisma.TransactionClient) {
  if (usingAppPostgres()) {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('soji_app_admission'))`;
    const settings = await prisma.appSetting.findMany({ where: { key: { in: SEAT_KEYS } } });
    return parseAppSettings((key) => settings.find((s) => s.key === key)?.value);
  }
  await tx.$executeRaw`INSERT INTO AppSetting (\`key\`, value, updatedAt) VALUES ('app_admission_lock', '', NOW(3)) ON DUPLICATE KEY UPDATE updatedAt = updatedAt`;
  const settings = await tx.appSetting.findMany({ where: { key: { in: SEAT_KEYS } } });
  return parseAppSettings((key) => settings.find((s) => s.key === key)?.value);
}

/** Serializes new admission across workers. MySQL releases the row lock on commit or rollback. */
export async function seatTransaction<T>(work: (tx: Prisma.TransactionClient, now: Date, settings: ReturnType<typeof parseAppSettings>) => Promise<T>) {
  if (usingAppPostgres()) {
    const settings = await prisma.appSetting.findMany({ where: { key: { in: ["app_seat_cap", "app_signup_open", "app_trial_emails_enabled"] } } });
    const locked = async (tx: Prisma.TransactionClient) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('soji_app_admission'))`;
      return work(tx, new Date(), parseAppSettings((key) => settings.find((s) => s.key === key)?.value));
    };
    const current = stripeTransaction();
    return current ? locked(current as unknown as Prisma.TransactionClient) :
      appDb().$transaction(locked, { isolationLevel: "ReadCommitted", timeout: 15_000 });
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`INSERT INTO AppSetting (\`key\`, value, updatedAt) VALUES ('app_admission_lock', '', NOW(3)) ON DUPLICATE KEY UPDATE updatedAt = updatedAt`;
    const settings = await tx.appSetting.findMany({ where: { key: { in: ["app_seat_cap", "app_signup_open", "app_trial_emails_enabled"] } } });
    return work(tx, new Date(), parseAppSettings((key) => settings.find((s) => s.key === key)?.value));
  }, { isolationLevel: "ReadCommitted", timeout: 15_000 });
}

