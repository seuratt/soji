import type { Prisma } from "@prisma/client";
import { asPlan } from "./account";
import { appDb, stripeTransaction, usingAppPostgres } from "./db";
import { effectivePlan, grantActive } from "./entitlements";
import { lockAdmission, occupiedSeats } from "./seats";

/**
 * Offered PRO access (APP-136, contract APP-122 §5). Separate from Stripe: it never writes plan, tier, Stripe fields,
 * SubEvent or the trial, so it never shows up as revenue or as a paying account. Access is AcademyLearner.proGrantEndsAt,
 * a mirror of the latest ProGrant written in the same transaction, and ends exactly at that instant.
 */
export const GRANT_DAYS = 30;
export const GRANT_MS = GRANT_DAYS * 86_400_000;
/** PASS: the Onda B 7-day pass, paid once in Stripe (ticketRef = the Checkout Session). */
export const GRANT_ORIGINS = ["ADMIN", "INVITE", "TEST", "PASS"] as const;
export type GrantOrigin = (typeof GRANT_ORIGINS)[number];

export type GrantConflict = "unavailable" | "unverified" | "trial" | "subscription" | "checkout" | "granted" | "offered";
export type GrantAccount = {
  deletedAt: Date | null; emailVerifiedAt: Date | null; plan: string; trialEndsAt: Date | null;
  currentPeriodEnd: Date | null; stripeSubId: string | null; checkoutRef: string | null; proGrantEndsAt: Date | null;
};

/** Why this account cannot receive offered PRO now. Pure, so the rule is tested with a fixed clock. */
export function grantConflict(a: GrantAccount | null, now: Date, opts: { requireVerified?: boolean } = {}): GrantConflict | null {
  if (!a || a.deletedAt) return "unavailable";
  if (opts.requireVerified !== false && !a.emailVerifiedAt) return "unverified";
  if (a.checkoutRef) return "checkout";
  const plan = effectivePlan(a, now);
  // A live or unpaid subscription always wins (APP-122 §5 "Cobrança"); a cancelled one still runs to its period end.
  if (plan === "ACTIVE" || plan === "PAST_DUE" || plan === "CANCELED_UNTIL_END") return "subscription";
  if (a.stripeSubId && asPlan(a.plan) !== "FREE") return "subscription";
  if (plan === "TRIAL") return "trial";
  if (grantActive(a, now)) return "granted";
  return null;
}

export const grantAccountSelect = {
  deletedAt: true, emailVerifiedAt: true, plan: true, trialEndsAt: true, currentPeriodEnd: true,
  stripeSubId: true, checkoutRef: true, proGrantEndsAt: true, email: true,
} as const;

/** An invitation still offering PRO to this person holds their seat; a second grant would stack (APP-122 §5). */
export async function pendingOffer(tx: Pick<Prisma.TransactionClient, "appInvitation">, email: string, now: Date, exceptInvite?: string) {
  return tx.appInvitation.findFirst({
    where: { email, grantState: "OFFERED", acceptedAt: null, grantUntil: { gt: now }, ...(exceptInvite ? { id: { not: exceptInvite } } : {}) },
    select: { id: true },
  });
}

/** Seat check under the admission lock. The person already holding a seat (trial, checkout, offer) is not counted twice. */
export async function seatAvailable(tx: Prisma.TransactionClient, now: Date, holder: string | null) {
  const settings = await lockAdmission(tx);
  const seats = await occupiedSeats(tx, now, settings.trialEmailsEnabled);
  return (!!holder && seats.has(holder)) || seats.size < settings.seatCap;
}

export async function lockGrantAccount(tx: Prisma.TransactionClient, accountId: string) {
  const rows = usingAppPostgres()
    ? await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "AcademyLearner" WHERE id = ${accountId} FOR UPDATE`
    : await tx.$queryRaw<{ id: string }[]>`SELECT id FROM AcademyLearner WHERE id = ${accountId} FOR UPDATE`;
  if (!rows.length) return null;
  return tx.academyLearner.findUnique({ where: { id: accountId }, select: grantAccountSelect });
}

/** Writes the grant and its mirror. Callers hold the account lock and have checked grantConflict. */
export async function writeGrant(tx: Prisma.TransactionClient, g: {
  accountId: string; origin: GrantOrigin; reason: string; ticketRef?: string | null; grantedBy: string;
  invitationId?: string | null; now: Date; days?: number;
}) {
  const endsAt = new Date(g.now.getTime() + (g.days ?? GRANT_DAYS) * 86_400_000);
  const grant = await tx.proGrant.create({
    data: {
      accountId: g.accountId, origin: g.origin, reason: g.reason, ticketRef: g.ticketRef || null, grantedBy: g.grantedBy,
      invitationId: g.invitationId ?? null, startsAt: g.now, endsAt,
    },
    select: { id: true, endsAt: true },
  });
  await tx.academyLearner.update({ where: { id: g.accountId }, data: { proGrantEndsAt: endsAt } });
  return grant;
}

/** Ends the running grant now. The row stays (with who and why) for audit. */
export async function endGrant(tx: Prisma.TransactionClient, accountId: string, by: string, reason: string, now: Date) {
  const running = await tx.proGrant.findFirst({
    where: { accountId, revokedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }], select: { id: true },
  });
  if (!running) return null;
  await tx.proGrant.update({ where: { id: running.id }, data: { revokedAt: now, revokedBy: by, revokeReason: reason } });
  await tx.academyLearner.update({ where: { id: accountId }, data: { proGrantEndsAt: now } });
  return running;
}

/** ReadCommitted so that reads after the admission lock see every committed seat on both backends. */
export function grantTransaction<T>(work: (tx: Prisma.TransactionClient, now: Date) => Promise<T>) {
  return appDb().$transaction((tx) => work(tx as unknown as Prisma.TransactionClient, new Date()), {
    isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000,
  });
}

/** Effective state for the account file and the App: one of the grant rows, read in display order. */
export type GrantRow = {
  id: string; origin: string; reason: string; ticketRef: string | null; grantedBy: string;
  startsAt: Date; endsAt: Date; revokedAt: Date | null; revokedBy: string | null; revokeReason: string | null;
};
export function grantStatus(g: Pick<GrantRow, "startsAt" | "endsAt" | "revokedAt">, now: Date) {
  if (g.revokedAt) return "REVOKED" as const;
  if (now < g.startsAt) return "SCHEDULED" as const;
  return now < g.endsAt ? "ACTIVE" as const : "ENDED" as const;
}

/**
 * Accounts on the old internal test plan (before APP-136 it wrote plan ACTIVE with no Stripe subscription, which counted as
 * paying). Pedro, 2026-11-25: they become offered PRO with origin TEST, keeping the same end date.
 */
const LEGACY_WHERE: Prisma.AcademyLearnerWhereInput = { deletedAt: null, plan: { in: ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"] }, stripeSubId: null, checkoutRef: null };

export const countLegacyTestPlans = () => appDb().academyLearner.count({ where: LEGACY_WHERE });

/** Idempotent: each account is re-checked under its lock; plan back to FREE, the period becomes a TEST grant with the same end. */
export async function convertLegacyTestPlans(by: string, onEach?: (tx: Prisma.TransactionClient, accountId: string, endsAt: Date) => Promise<void>) {
  const ids = (await appDb().academyLearner.findMany({ where: LEGACY_WHERE, select: { id: true } })).map((a) => a.id);
  let converted = 0;
  for (const id of ids) {
    const done = await grantTransaction(async (tx, now) => {
      if (!(await lockGrantAccount(tx, id))) return false;
      const acc = await tx.academyLearner.findFirst({ where: { id, ...LEGACY_WHERE }, select: { currentPeriodEnd: true } });
      if (!acc) return false;
      const endsAt = acc.currentPeriodEnd ?? now;
      await tx.proGrant.create({
        data: { accountId: id, origin: "TEST", reason: "LEGACY_TEST_PLAN", grantedBy: by, startsAt: new Date(Math.min(now.getTime(), endsAt.getTime() - GRANT_MS)), endsAt },
      });
      await tx.academyLearner.update({ where: { id }, data: { plan: "FREE", currentPeriodEnd: null, proGrantEndsAt: endsAt } });
      await onEach?.(tx, id, endsAt);
      return true;
    });
    if (done) converted++;
  }
  return { found: ids.length, converted };
}

/**
 * Onda B · a paid 7-day pass (one Stripe payment, no renewal). Once per Checkout Session; a pass bought while Pro is
 * offered or another pass runs starts where that one ends, so nothing paid is lost. A live subscription is left alone (the
 * payment is then refunded by hand; the pass button is not shown to subscribers).
 */
/**
 * Runs `work` in the Stripe webhook's own App transaction when there is one (Postgres: recordPostgresStripeEvent, where the
 * transaction client has no $transaction), otherwise in a new transaction.
 */
function passTx<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const current = stripeTransaction();
  return current ? work(current as unknown as Prisma.TransactionClient) : appDb().$transaction(work);
}

export async function grantPass(accountId: string, sessionId: string, days: number, now = new Date()): Promise<"granted" | "already" | "subscription" | "unavailable"> {
  return passTx(async (tx) => {
    const acc = await lockGrantAccount(tx, accountId);
    if (!acc || acc.deletedAt) return "unavailable";
    if (await tx.proGrant.findFirst({ where: { accountId, origin: "PASS", ticketRef: sessionId }, select: { id: true } })) return "already";
    const plan = effectivePlan(acc, now);
    if (plan === "ACTIVE" || plan === "PAST_DUE" || plan === "CANCELED_UNTIL_END") return "subscription";
    const from = acc.proGrantEndsAt && acc.proGrantEndsAt > now ? acc.proGrantEndsAt : now;
    const endsAt = new Date(from.getTime() + days * 86_400_000);
    await tx.proGrant.create({ data: { accountId, origin: "PASS", reason: "PASS_7D", ticketRef: sessionId, grantedBy: "stripe", startsAt: from, endsAt } });
    // A running free week is left as it is: while the pass runs, getEntitlement reads the account as granted Pro (no trial limits).
    await tx.academyLearner.update({ where: { id: accountId }, data: { proGrantEndsAt: endsAt } });
    return "granted";
  });
}

/**
 * Onda B · a refunded 7-day pass (the 14-day refund): its grant is revoked and its days come off. A pass bought after it
 * (stacked) moves back by the same days, so the account keeps only what it paid for. Idempotent (already revoked → "already").
 */
export async function refundPass(sessionId: string, now = new Date()): Promise<"revoked" | "already" | "none"> {
  return passTx(async (tx) => {
    const g = await tx.proGrant.findFirst({ where: { origin: "PASS", ticketRef: sessionId } });
    if (!g) return "none";
    const acc = await lockGrantAccount(tx, g.accountId);
    if (!acc) return "none";
    if (g.revokedAt) return "already";
    await tx.proGrant.update({ where: { id: g.id }, data: { revokedAt: now, revokedBy: "stripe", revokeReason: "PASS_REFUNDED" } });
    // Days of this pass still ahead of now (all of them if it had not started yet).
    const from = g.startsAt > now ? g.startsAt : now;
    const cut = Math.max(0, g.endsAt.getTime() - from.getTime());
    const later = await tx.proGrant.findMany({ where: { accountId: g.accountId, origin: "PASS", revokedAt: null, startsAt: { gte: g.endsAt } } });
    for (const p of later) await tx.proGrant.update({ where: { id: p.id }, data: { startsAt: new Date(p.startsAt.getTime() - cut), endsAt: new Date(p.endsAt.getTime() - cut) } });
    const live = await tx.proGrant.findFirst({ where: { accountId: g.accountId, revokedAt: null, endsAt: { gt: now } }, orderBy: { endsAt: "desc" }, select: { endsAt: true } });
    await tx.academyLearner.update({ where: { id: g.accountId }, data: { proGrantEndsAt: live?.endsAt ?? now } });
    return "revoked";
  });
}
