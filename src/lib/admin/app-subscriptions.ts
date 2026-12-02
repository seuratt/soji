import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { appDb } from "@/lib/app/db";
import { getEntitlement } from "@/lib/app/entitlements";
import { requireAppAdmin } from "./app-access";
import { recordAppAdminAudit } from "./app-audit";

/**
 * APP-139 · Subscriptions and payments queue. Rows come only from the Stripe projection (BillingState, APP-138), so offered
 * PRO, trials and test access never show up as paying. Cadence is the one confirmed by the Stripe item.
 */
export const subscriptionViews = {
  all: "Todas", monthly: "Mensais", yearly: "Anuais", overdue: "Em atraso", recovered: "Recuperadas (30 dias)",
  ending: "Em cancelamento", unconfirmed: "Por confirmar",
} as const;
export type SubscriptionView = keyof typeof subscriptionViews;
export type SubscriptionsParams = Record<string, string | string[] | undefined>;

const LIVE = ["active", "trialing", "past_due", "unpaid"];
const PAGE = 20;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseSubscriptionsParams(params: SubscriptionsParams) {
  const view = one(params.view);
  const page = Number(one(params.page));
  return {
    view: (view && Object.hasOwn(subscriptionViews, view) ? view : "all") as SubscriptionView,
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10_000) : 1,
  };
}
export const subscriptionsHref = (f: Partial<ReturnType<typeof parseSubscriptionsParams>> = {}) => {
  const q = new URLSearchParams({ tab: "subscriptions" });
  if (f.view && f.view !== "all") q.set("view", f.view);
  if (f.page && f.page > 1) q.set("page", String(f.page));
  return `/admin/app?${q}`;
};

export function viewWhere(view: SubscriptionView, now: Date): Prisma.BillingStateWhereInput {
  const live = { status: { in: LIVE } };
  switch (view) {
    case "monthly": return { ...live, cadence: "MONTHLY" };
    case "yearly": return { ...live, cadence: "YEARLY" };
    // A debt is an unpaid subscription invoice; a paid or one-off invoice is never shown as debt.
    case "overdue": return { status: { in: ["past_due", "unpaid"] }, invoiceKind: { in: ["FAILED", "RETRY", "OPEN"] }, NOT: { invoiceStatus: "paid" } };
    case "recovered": return { invoiceKind: "RECOVERED", invoiceAt: { gte: new Date(now.getTime() - 30 * 86_400_000) } };
    case "ending": return { status: { in: ["active", "trialing"] }, cancelAtPeriodEnd: true };
    case "unconfirmed": return { syncState: "UNCONFIRMED" };
    default: return { subscriptionId: { not: null } };
  }
}

/** Monthly equivalent of live subscriptions per currency (yearly / 12). Definition shown next to the number. */
function monthlyEquivalent(rows: { cadence: string | null; amountCents: number | null; currency: string | null; status: string | null; freeMonth?: boolean }[]) {
  const sums = new Map<string, number>();
  for (const r of rows) {
    if (!r.currency || r.amountCents == null || !r.status || !["active", "trialing"].includes(r.status)) continue;
    // APP-555 (M5): a founder in the free month pays 0 € this month.
    if (r.freeMonth) continue;
    const monthly = r.cadence === "YEARLY" ? r.amountCents / 12 : r.cadence === "MONTHLY" ? r.amountCents : null;
    if (monthly != null) sums.set(r.currency, (sums.get(r.currency) ?? 0) + monthly);
  }
  return [...sums].map(([currency, cents]) => ({ currency, cents: Math.round(cents) }));
}

export async function readAppSubscriptions(params: SubscriptionsParams) {
  const access = await requireAppAdmin("billing:read");
  const filters = parseSubscriptionsParams(params);
  const now = new Date();
  const db = appDb();
  // Rows of erased accounts are deleted with them; anything left without a live account is filtered below.
  const where = viewWhere(filters.view, now);
  const [total, page, counts, live] = await Promise.all([
    db.billingState.count({ where }),
    db.billingState.findMany({ where, orderBy: [{ syncedAt: "desc" }, { accountId: "asc" }], skip: (filters.page - 1) * PAGE, take: PAGE }),
    Promise.all((Object.keys(subscriptionViews) as SubscriptionView[]).map(async (v) => [v, await db.billingState.count({ where: viewWhere(v, now) })] as const)),
    db.billingState.findMany({ where: { status: { in: LIVE } }, select: { accountId: true, cadence: true, amountCents: true, currency: true, status: true, periodEnd: true, subscriptionId: true } }),
  ]);
  // APP-555 (M5 / r3): founder free month and invite days from the extension ledger and the founder row only (never from
  // "trialing" alone), against each subscription's current end.
  const states = new Map([...live, ...page].map((r) => [r.accountId, r]));
  const ids = [...states.keys()];
  const emails = new Map((ids.length ? await db.academyLearner.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } }) : []).map((a) => [a.id, a.email]));
  const { extensionInfoFor, billingPhase } = await import("@/lib/app/founder-bonus");
  const info = await extensionInfoFor(ids.filter((id) => emails.has(id)).map((id) => ({ id, email: emails.get(id)!, subscriptionId: states.get(id)?.subscriptionId ?? null, periodEnd: states.get(id)?.periodEnd ?? null })));
  const phaseOf = (r: { accountId: string; status: string | null }) => {
    const x = info.get(r.accountId);
    return x ? billingPhase({ status: r.status, now, ...x }) : null;
  };
  const inviteDaysOf = (accountId: string) => info.get(accountId)?.inviteDays ?? 0;
  const accounts = new Map((await db.academyLearner.findMany({
    where: { id: { in: page.map((r) => r.accountId) }, deletedAt: null },
    select: { id: true, name: true, email: true, plan: true, trialEndsAt: true, trialUsedAt: true, currentPeriodEnd: true, cvChecksMonth: true, cvChecksUsed: true, proGrantEndsAt: true, tier: true },
  })).map((a) => [a.id, a]));
  await recordAppAdminAudit(prisma, access, { targetId: "subscriptions", targetType: "BILLING_QUEUE", action: "VIEW", reason: "SUBSCRIPTIONS_QUEUE", field: filters.view });
  const canManage = access.actor.capabilities.has("billing:write");
  return {
    filters, total, pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts) as Record<SubscriptionView, number>,
    // Free month and running invite days: 0 € this month (r3 decision, see billingPhase).
    monthlyEquivalent: monthlyEquivalent(live.map((r) => ({ ...r, freeMonth: phaseOf(r) === "free" || phaseOf(r) === "invite" }))),
    canManage,
    rows: page.flatMap((r) => {
      const a = accounts.get(r.accountId);
      if (!a) return [];
      const ent = getEntitlement(a, now);
      return [{ ...r, founderBonus: phaseOf(r), inviteDays: inviteDaysOf(r.accountId), account: { id: a.id, name: a.name, email: a.email }, access: { plan: ent.plan, paid: ent.paid, granted: ent.granted, plus: ent.plus } }];
    }),
  };
}

/** Stripe dashboard links for operators who may manage billing (test objects live under /test). */
export const stripeDashboard = (kind: "subscriptions" | "invoices", id: string) =>
  `https://dashboard.stripe.com/${process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") ? "test/" : ""}${kind}/${encodeURIComponent(id)}`;
