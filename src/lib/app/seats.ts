import type { Prisma } from "@prisma/client";
import { appDb, stripeTransaction, usingAppPostgres } from "./db";
import { prisma } from "@/lib/prisma";
import { retainsOperationalSeat } from "@/lib/pro/window";
import { WEBHOOK_GRACE_MS } from "./entitlements";
import { parseAppSettings } from "./settings";

export type SeatDb = Pick<Prisma.TransactionClient, "academyLearner" | "proWaitlist">;
type SeatAccount = {
  id: string; email: string; plan: string; trialEndsAt: Date | null;
  currentPeriodEnd: Date | null; founderWindowEndsAt: Date | null;
  checkoutRef: string | null;
};
const paidPlans = ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"];

export async function occupiedSeats(db: SeatDb, now: Date, noticesOn: boolean) {
  const accounts = await db.academyLearner.findMany({
    where: { deletedAt: null, OR: [{ plan: { in: ["TRIAL", ...paidPlans] } }, { checkoutRef: { not: null } }] },
    select: { id: true, email: true, plan: true, trialEndsAt: true, currentPeriodEnd: true, founderWindowEndsAt: true, checkoutRef: true },
  });
  const reserved = new Set(accounts.filter((a) => usesSeat(a, now)).map((a) => a.id));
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
  if (a.plan === "TRIAL") return !a.trialEndsAt || a.trialEndsAt > now;
  return paidPlans.includes(a.plan) && (!a.currentPeriodEnd || a.currentPeriodEnd.getTime() + WEBHOOK_GRACE_MS >= now.getTime());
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

