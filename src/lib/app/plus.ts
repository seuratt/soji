import { appDb, stripeTransaction } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";

/**
 * Pro+ and one-off packs (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §10–11). Prices live in Stripe; this code
 * only knows their ids (env). Nothing is sold until payments, the feature switch and the price id are all set.
 */
export const PACKS = {
  interview5: { kind: "INTERVIEW", qty: 5, env: "STRIPE_PRICE_PACK_INTERVIEW5" },
  cv5: { kind: "CV_REVIEW", qty: 5, env: "STRIPE_PRICE_PACK_CV5" },
  human1: { kind: "HUMAN_REVIEW", qty: 1, env: "STRIPE_PRICE_PACK_HUMAN1" },
  /** AI preparations (CV + message for a job), shared with the weekly pool: bought when the week's ones run out. */
  prep3: { kind: "JOB_PREP", qty: 3, env: "STRIPE_PRICE_PACK_PREP3" },
  prep10: { kind: "JOB_PREP", qty: 10, env: "STRIPE_PRICE_PACK_PREP10" },
} as const;
export type PackId = keyof typeof PACKS;
/** "MATCH" stays readable for credits bought before the Market Match pack was withdrawn (Pedro, 2026-11-25). */
export type CreditKind = (typeof PACKS)[PackId]["kind"] | "MATCH";
export const isPackId = (x: string): x is PackId => x in PACKS;

export const plusPriceId = () => process.env.STRIPE_PRICE_PLUS_MONTH || null;
export const packPriceId = (p: PackId) => process.env[PACKS[p].env] || null;

/** Human reviews the owner can do per month (Pro+ monthly ones), from the admin; default 10. */
export async function plusCapacity(): Promise<number> {
  const row = await prisma.appSetting.findUnique({ where: { key: "app_plus_capacity" } }).catch(() => null);
  const n = Number(row?.value);
  return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : 10;
}

export async function creditBalance(accountId: string): Promise<Record<CreditKind, number>> {
  const rows = await appDb().proCredit.groupBy({ by: ["kind"], where: { accountId }, _sum: { qty: true } });
  const out = { INTERVIEW: 0, CV_REVIEW: 0, MATCH: 0, HUMAN_REVIEW: 0, JOB_PREP: 0 } as Record<CreditKind, number>;
  for (const r of rows) if (r.kind in out) out[r.kind as CreditKind] = Math.max(0, r._sum.qty ?? 0);
  return out;
}

/** Paid pack checkout (webhook): grants the credits once per Stripe session. */
export async function grantPack(accountId: string, pack: string, sessionId: string): Promise<boolean> {
  if (!isPackId(pack)) return false;
  const transaction = stripeTransaction();
  if (transaction) await transaction.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${sessionId}))`;
  if (await appDb().proCredit.findFirst({ where: { ref: sessionId }, select: { id: true } })) return true;
  await appDb().proCredit.create({ data: { accountId, kind: PACKS[pack].kind, qty: PACKS[pack].qty, ref: sessionId } });
  return true;
}

export const monthKey = (now: Date) => now.toISOString().slice(0, 7);
