import { appDb, usingAppPostgres } from "@/lib/app/db";
import { occupiedSeats } from "./seats";
import { getAppSettings } from "./settings";
import { appAccountEvidence } from "./account-scope";
import { PLANS } from "./account";
import { funnel } from "./onda-c";

/**
 * Subscription overview for /admin/app (APP-120). Everything comes from the database: plan counts on the account, money from
 * SubEvent rows written by the Stripe webhook (APP-041). No estimates: when there are no events, the numbers say 0.
 */
const DAY = 86_400_000;

export async function appAdminStats(now = new Date()) {
  const since30 = new Date(now.getTime() - 30 * DAY);
  const since7 = new Date(now.getTime() - 7 * DAY);
  const [byPlan, appAccounts, onboarded, trials7, paid30, cancels30, reasons, waitlist, occupied, offered] = await Promise.all([
    appDb().academyLearner.groupBy({ by: ["plan"], where: { deletedAt: null }, _count: true }),
    appDb().academyLearner.count({ where: { deletedAt: null, OR: [appAccountEvidence, { appInvitations: { some: { acceptedAt: { not: null } } } }] } }),
    appDb().academyLearner.count({ where: { deletedAt: null, onboardingStep: { gte: 5 } } }),
    appDb().subEvent.count({ where: { type: "TRIAL_START", at: { gte: since7 } } }),
    appDb().subEvent.aggregate({ where: { type: "PAID", at: { gte: since30 } }, _sum: { amountCents: true }, _count: true }),
    appDb().subEvent.count({ where: { type: { in: ["CANCELED", "ENDED"] }, at: { gte: since30 } } }),
    appDb().cancelReason.groupBy({ by: ["reason"], _count: true }),
    appDb().academyLearner.count({ where: { deletedAt: null, waitlistAt: { not: null }, plan: "FREE" } }),
    getAppSettings().then((settings) => occupiedSeats(appDb(), now, settings.trialEmailsEnabled)),
    // APP-136: offered PRO running now, without a live Stripe subscription. Never counted as paying.
    appDb().academyLearner.count({ where: { deletedAt: null, proGrantEndsAt: { gt: now }, plan: { notIn: ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"] } } }),
  ]);
  const plans = Object.fromEntries(PLANS.map((p) => [p, 0])) as Record<(typeof PLANS)[number], number>;
  for (const r of byPlan) if (r.plan in plans) plans[r.plan as keyof typeof plans] = r._count;
  return {
    plans,
    seatsUsed: occupied.size,
    offered,
    appAccounts,
    onboarded,
    trials7,
    revenue30Cents: paid30._sum.amountCents ?? 0,
    payments30: paid30._count,
    cancels30,
    reasons: reasons.map((r) => ({ reason: r.reason, n: r._count })).sort((a, b) => b.n - a.n),
    waitlist,
  };
}

/**
 * Onda C · retention funnel for /admin/app: accounts created in the last `days` days, step by step (profile → CV → first AI
 * preparation → application → alerts → came back on day 2 / day 7 → checkout → paid). "Came back" reads appLastSeenAt, which
 * exists from Onda C on: older accounts show as not back.
 */
export async function retentionFunnel(days = 30, now = new Date()) {
  const since = new Date(now.getTime() - days * DAY);
  const accounts = await appDb().academyLearner.findMany({ where: { deletedAt: null, createdAt: { gte: since } }, select: { id: true, createdAt: true, appLastSeenAt: true } });
  const ids = accounts.map((a) => a.id);
  if (!ids.length) return funnel([], now);
  const set = async (p: Promise<{ accountId: string }[]>) => new Set((await p).map((r) => r.accountId));
  const inIds = { accountId: { in: ids } };
  const [profile, cvFile, cvVersion, prep, applied, alerts, checkout, paid] = await Promise.all([
    set(appDb().proProfile.findMany({ where: inIds, select: { accountId: true } })),
    set(appDb().proCvFile.findMany({ where: inIds, select: { accountId: true }, distinct: ["accountId"] })),
    set(appDb().cvVersion.findMany({ where: inIds, select: { accountId: true }, distinct: ["accountId"] })),
    set(appDb().jobPrep.findMany({ where: inIds, select: { accountId: true }, distinct: ["accountId"] })),
    set(appDb().proApplication.findMany({ where: { ...inIds, appliedAt: { not: null } }, select: { accountId: true }, distinct: ["accountId"] })),
    set(appDb().jobAlertPref.findMany({ where: { ...inIds, frequency: { not: "OFF" } }, select: { accountId: true } })),
    set(appDb().trialNotice.findMany({ where: { ...inIds, kind: "ckout" }, select: { accountId: true } })),
    set(appDb().subEvent.findMany({ where: { ...inIds, type: "PAID" }, select: { accountId: true }, distinct: ["accountId"] })),
  ]);
  return funnel(
    accounts.map((a) => ({
      createdAt: a.createdAt,
      lastSeenAt: a.appLastSeenAt,
      profile: profile.has(a.id),
      cv: cvFile.has(a.id) || cvVersion.has(a.id),
      prep: prep.has(a.id),
      applied: applied.has(a.id),
      alerts: alerts.has(a.id),
      checkout: checkout.has(a.id) || paid.has(a.id),
      paid: paid.has(a.id),
    })),
    now,
  );
}
