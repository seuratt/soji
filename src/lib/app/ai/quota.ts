import type { Prisma } from "@prisma/client";
import { appDb } from "@/lib/app/db";
import { JOB_PREP_COUNTED } from "@/lib/app/job-prep/core";
import { COUNTED as CV_AI_COUNTED } from "@/lib/app/cv-ai/core";
import { getAppSettings } from "@/lib/app/settings";
import {
  CREDIT_COSTS_FOR_UI, CREDIT_KINDS, PLAN_CREDITS, billingPeriodOf, creditCost, creditPlanOf, creditsAllowance, creditWindow, inWindow, rowCredits,
  type CreditAllowance, type CreditCosts, type CreditPeriod, type CreditPlan, type ProPeriod,
} from "@/lib/app/ai/credits";

/**
 * AI credits (Pedro, 2026-12-13) — the database side of src/lib/app/ai/credits.ts. ONE credit balance for every AI kind:
 * JobPrep (FULL 3, MESSAGE 1, LETTER 1) and AiCvRequest (REVIEW/LANGUAGE/CREATE 2). The plan allowance is derived from the rows
 * of both queues (FAILED and free regenerations never count), so there is nothing to migrate. Extras = pack/reward ProCredit
 * rows in credits; their spends are ProCredit rows with ref = the item (see credits.ts for the scheme).
 *
 * Before 2026-12-13 this was APP-559's weekly pool of uses (`aiPoolCounts`, kept below for older callers and diagnostics).
 */
type PoolDb = Pick<Prisma.TransactionClient, "jobPrep" | "aiCvRequest" | "proCredit" | "aviSearch">;
/** AviSearch statuses that hold their 2 credits (FAILED and REFUNDED give them back). */
export const AVI_SEARCH_COUNTED = ["QUEUED", "RUNNING", "DONE"];
type CreditDb = PoolDb & Pick<Prisma.TransactionClient, "proGrant" | "billingState">;

export type CreditEnt = { paid: boolean; trialLimited: boolean; freePrep?: boolean; readOnly?: boolean; granted?: boolean };

export type AiCreditState = CreditAllowance & {
  plan: CreditPlan;
  period: CreditPeriod;
  /** Lisbon "YYYY-MM-DD": month → when the 40/50/60 come back; pass → the day the pass (and its credits) ends; free → null. */
  resetsOn: string | null;
  /** Pro: the billing period the allowance follows (month 40, quarter 50, year 60); null on other plans. */
  proPeriod: ProPeriod | null;
};

/** The pass grant running now (Onda B 7-day pass: ProGrant origin PASS, not revoked), if any. */
async function activePass(accountId: string, now: Date, db: CreditDb) {
  return db.proGrant.findFirst({
    where: { accountId, origin: "PASS", revokedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: { startsAt: "desc" }, select: { startsAt: true, endsAt: true },
  });
}

const LIVE_SUB = ["active", "trialing", "past_due"];

/** The Stripe subscription that is live now (support projection), with its current period and cadence. */
async function liveSubscription(accountId: string, db: CreditDb) {
  const s = await db.billingState.findUnique({ where: { accountId }, select: { status: true, cadence: true, periodStart: true, periodEnd: true } });
  return s && s.status && LIVE_SUB.includes(s.status) ? s : null;
}

/** Pass credits not used before Pro started (items made from the pass start until `proFrom`). */
async function passLeftover(accountId: string, pass: { startsAt: Date; endsAt: Date }, proFrom: Date, db: CreditDb): Promise<number> {
  const until = new Date(Math.min(pass.endsAt.getTime(), Math.max(pass.startsAt.getTime(), proFrom.getTime())));
  if (until.getTime() <= pass.startsAt.getTime()) return PLAN_CREDITS.pass;
  const createdAt = { gte: pass.startsAt, lt: until };
  const [preps, cvs] = await Promise.all([
    db.jobPrep.findMany({ where: { accountId, status: { in: JOB_PREP_COUNTED }, freeRegen: false, pairOf: null, createdAt }, select: { kind: true } }),
    db.aiCvRequest.findMany({ where: { accountId, status: { in: CV_AI_COUNTED }, createdAt }, select: { kind: true } }),
  ]);
  const searches = await db.aviSearch.count({ where: { accountId, status: { in: AVI_SEARCH_COUNTED }, createdAt } });
  return Math.max(0, PLAN_CREDITS.pass - [...preps, ...cvs].reduce((s, r) => s + creditCost(r.kind), 0) - searches * creditCost("SEARCH"));
}

/**
 * Credits of `accountId` now: plan allowance of the period, extras, and what is left. Call it inside the request transaction
 * (with the account row locked) to enforce, or outside to show. `rewardOn` defaults to the `gamification_chest_reward` switch.
 */
export async function aiCreditState(accountId: string, ent: CreditEnt, now: Date, db: CreditDb = appDb(), opts: { rewardOn?: boolean } = {}): Promise<AiCreditState> {
  // Pro counts 40/50/60 a month (monthly/quarter/year plan, Pedro 2026-12-15) from the billing date (Pedro, 2026-12-14): a live Stripe subscription wins over a pass, and the pass's
  // leftover stays on top until the pass ends. Offered access without a subscription: pass if one runs, else calendar month.
  const eligible = ent.paid && !ent.trialLimited && !ent.freePrep;
  const [passRow, sub] = eligible
    ? await Promise.all([activePass(accountId, now, db), liveSubscription(accountId, db)])
    : [null, null];
  const subscribed = !!sub?.periodStart && ent.granted !== true;
  const pass = subscribed ? null : passRow;
  const plan = creditPlanOf(ent, !!pass);
  const w = creditWindow(plan, now, pass, subscribed ? sub!.periodStart : null);
  const created = w.from || w.to ? { createdAt: { ...(w.from ? { gte: w.from } : {}), ...(w.to ? { lt: w.to } : {}) } } : {};
  const bonus = subscribed && passRow && w.from ? await passLeftover(accountId, passRow, w.from, db) : 0;
  const rewardOn = opts.rewardOn ?? (await getAppSettings()).gamificationChestReward;

  const [preps, cvs, rows] = await Promise.all([
    db.jobPrep.findMany({ where: { accountId, status: { in: JOB_PREP_COUNTED }, freeRegen: false, pairOf: null, ...created }, select: { kind: true } }),
    db.aiCvRequest.findMany({ where: { accountId, status: { in: CV_AI_COUNTED }, ...created }, select: { kind: true } }),
    db.proCredit.findMany({ where: { accountId, kind: { in: CREDIT_KINDS } }, select: { kind: true, qty: true, ref: true } }),
  ]);
  const searches = await db.aviSearch.count({ where: { accountId, status: { in: AVI_SEARCH_COUNTED }, ...created } });
  const spent = [...preps, ...cvs].reduce((s, r) => s + creditCost(r.kind), 0) + searches * creditCost("SEARCH");

  // Granted extras: packs (Stripe session ref "cs_…") and CV_REVIEW/AI_CREDIT grants always; JOB_PREP rewards only while the
  // reward switch is on and not in the free week (APP-554 G7 rule).
  const rewardsCount = rewardOn && !ent.trialLimited;
  let extraGranted = 0;
  for (const r of rows) {
    if (r.qty <= 0) continue;
    if (r.kind === "JOB_PREP" && !r.ref?.startsWith("cs_") && !rewardsCount) continue;
    extraGranted += rowCredits(r.kind, r.qty);
  }

  // Spends count only while their item counts (FAILED gives them back); split by whether the item is in this window.
  const spends = rows.filter((r) => r.qty < 0 && !!r.ref);
  const refs = [...new Set(spends.map((r) => r.ref!))];
  const items = await countedItemTimes(refs, db);
  let extraSpentBefore = 0;
  let extraSpentInWindow = 0;
  for (const s of spends) {
    const at = items.get(s.ref!);
    if (!at) continue;
    const c = -rowCredits(s.kind, s.qty);
    if (inWindow(w, at)) extraSpentInWindow += c;
    else extraSpentBefore += c;
  }
  const proPeriod = plan === "pro" ? (subscribed ? billingPeriodOf(sub) : "month") : null;
  const a = creditsAllowance({ plan, spent, extraGranted, extraSpentBefore, extraSpentInWindow, bonus, proPeriod });
  return { ...a, plan, period: w.period, resetsOn: w.resetsOn, proPeriod };
}

/** The short shape the UI reads (credits counter, menu, "esta preparação usa 3"). */
export type AiCreditsView = { left: number; limit: number; used: number; extra: number; period: CreditPeriod; resetsOn: string | null; costs: CreditCosts };
export const creditsView = (s: AiCreditState): AiCreditsView => ({ left: s.left, limit: s.limit, used: s.used, extra: s.extra, period: s.period, resetsOn: s.resetsOn, costs: CREDIT_COSTS_FOR_UI });

/** Creation time of the items (either queue) that still count. */
async function countedItemTimes(ids: string[], db: PoolDb): Promise<Map<string, Date>> {
  if (!ids.length) return new Map();
  const [a, b] = await Promise.all([
    db.jobPrep.findMany({ where: { id: { in: ids }, status: { in: JOB_PREP_COUNTED } }, select: { id: true, createdAt: true } }),
    db.aiCvRequest.findMany({ where: { id: { in: ids }, status: { in: CV_AI_COUNTED } }, select: { id: true, createdAt: true } }),
  ]);
  const c = await db.aviSearch.findMany({ where: { id: { in: ids }, status: { in: AVI_SEARCH_COUNTED } }, select: { id: true, createdAt: true } });
  return new Map([...a, ...b, ...c].map((r) => [r.id, r.createdAt]));
}

/** CV AI rows paid with a CV_REVIEW pack credit (ProCredit qty -1, ref = the row): outside the old weekly pool (M11). */
async function packPaidIds(accountId: string, db: PoolDb): Promise<string[]> {
  const spent = await db.proCredit.findMany({ where: { accountId, kind: "CV_REVIEW", qty: { lt: 0 }, ref: { not: null } }, select: { ref: true } });
  return spent.map((s) => s.ref!).filter(Boolean);
}

/**
 * @deprecated 2026-12-13: AI usage is in credits (`aiCreditState`). Counts of USES in the old weekly pool (APP-559), kept for
 * older callers and tests; nothing enforces with it any more.
 */
export async function aiPoolCounts(accountId: string, weekOf: Date, db: PoolDb = appDb()): Promise<{ week: number; trial: number }> {
  const packPaid = await packPaidIds(accountId, db);
  const notPack = packPaid.length ? { id: { notIn: packPaid } } : {};
  const [pw, pt, cw, ct] = await Promise.all([
    db.jobPrep.count({ where: { accountId, weekOf, status: { in: JOB_PREP_COUNTED }, freeRegen: false, pairOf: null } }),
    db.jobPrep.count({ where: { accountId, status: { in: JOB_PREP_COUNTED }, freeRegen: false, pairOf: null } }),
    db.aiCvRequest.count({ where: { accountId, weekOf, status: { in: CV_AI_COUNTED }, ...notPack } }),
    db.aiCvRequest.count({ where: { accountId, status: { in: CV_AI_COUNTED }, ...notPack } }),
  ]);
  return { week: pw + cw, trial: pt + ct };
}

/** @deprecated 2026-12-13 (credits). Item ids (from either queue) that still count, with their week. */
export async function countedItemWeeks(ids: string[], db: PoolDb = appDb()): Promise<{ id: string; weekOf: Date }[]> {
  if (!ids.length) return [];
  const [a, b] = await Promise.all([
    db.jobPrep.findMany({ where: { id: { in: ids }, status: { in: JOB_PREP_COUNTED } }, select: { id: true, weekOf: true } }),
    db.aiCvRequest.findMany({ where: { id: { in: ids }, status: { in: CV_AI_COUNTED } }, select: { id: true, weekOf: true } }),
  ]);
  return [...a, ...b];
}
