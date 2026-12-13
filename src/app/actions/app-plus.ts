"use server";

import { appDb } from "@/lib/app/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appVisible } from "@/lib/app/gate";
import { creditBalance, isPackId, monthKey, packPriceId, plusCapacity, plusPriceId } from "@/lib/app/plus";

/**
 * Pro+ and one-off packs (spec 2026-11-18 §10–11). Selling needs payments on, the feature switch on and the Stripe price id.
 * Using a credit never needs Stripe.
 */
type Err = "signed_out" | "closed" | "no_price" | "not_paid" | "stripe" | "no_credit" | "busy" | "empty" | "full" | "used" | "invalid";
type R = { ok: true; url?: string } | { ok: false; error: Err };

async function stripeCustomer(account: { id: string; email: string; name: string; stripeCustomerId: string | null }) {
  const { getAppStripe } = await import("@/lib/app/stripe-app");
  const stripe = getAppStripe();
  if (!stripe) return null;
  let customer = account.stripeCustomerId;
  if (!customer) {
    const c = await stripe.customers.create({ email: account.email, name: account.name || undefined, metadata: { accountId: account.id, kind: "app" } });
    customer = c.id;
    await appDb().academyLearner.update({ where: { id: account.id }, data: { stripeCustomerId: customer } });
  }
  return { stripe, customer };
}

/** The AI-preparation packs on sale, with their price from Stripe. Empty until payments, the pack switch and the price ids are set. */
export async function prepPackOffers(): Promise<{ offers: { id: "prep3" | "prep10"; qty: number; price: string }[] }> {
  if (!(await appVisible())) return { offers: [] };
  const { account } = await currentAccess();
  const s = await getAppSettings();
  if (!account || !s.billingEnabled || !s.packsEnabled) return { offers: [] };
  const { getStripe } = await import("@/lib/cv/stripe");
  const { formatMoney } = await import("@/lib/app/money");
  const stripe = getStripe();
  if (!stripe) return { offers: [] };
  const out: { id: "prep3" | "prep10"; qty: number; price: string }[] = [];
  for (const id of ["prep3", "prep10"] as const) {
    const priceId = packPriceId(id);
    const p = priceId ? await stripe.prices.retrieve(priceId).catch(() => null) : null;
    if (p?.unit_amount != null) out.push({ id, qty: id === "prep3" ? 3 : 10, price: formatMoney(p.unit_amount, p.currency.toUpperCase(), account.locale ?? "pt") });
  }
  return { offers: out };
}

export async function buyPack(pack: string): Promise<R> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const s = await getAppSettings();
  if (!s.billingEnabled || !s.packsEnabled || !isPackId(pack)) return { ok: false, error: "closed" };
  // Onda B: a free account may buy AI-preparation packs too (after its 1 free preparation).
  const freeBuys = !ent.paid && pack.startsWith("prep") && (await import("@/lib/pro/onda-b-server").then((m) => m.ondaBFor(account))).on;
  if (!ent.paid && !freeBuys) return { ok: false, error: "not_paid" };
  const price = packPriceId(pack);
  if (!price) return { ok: false, error: "no_price" };
  const { absoluteUrl } = await import("@/lib/site");
  const { appLocale, appPath } = await import("@/lib/app/copy");
  const l = appLocale(account.locale);
  try {
    const sc = await stripeCustomer(account);
    if (!sc) return { ok: false, error: "closed" };
    const session = await sc.stripe.checkout.sessions.create({
      mode: "payment",
      customer: sc.customer,
      client_reference_id: account.id,
      line_items: [{ price, quantity: 1 }],
      metadata: { kind: "app", pack, accountId: account.id },
      invoice_creation: { enabled: true },
      locale: l === "pt" ? "pt" : l === "es" ? "es" : "en",
      success_url: absoluteUrl(`${appPath(l, "/billing")}?pack=1`),
      cancel_url: absoluteUrl(appPath(l, "/billing")),
    });
    return session.url ? { ok: true, url: session.url } : { ok: false, error: "stripe" };
  } catch (e) {
    console.error("[app] pack checkout failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "stripe" };
  }
}

/** Pro+: a new subscription with the Plus price, or a price swap (prorated) on the current subscription. */
export async function startPlus(): Promise<R> {
  if (!(await appVisible())) return { ok: false, error: "signed_out" };
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  const s = await getAppSettings();
  if (!s.billingEnabled || !s.plusEnabled) return { ok: false, error: "closed" };
  const price = plusPriceId();
  if (!price) return { ok: false, error: "no_price" };
  if (ent.plus) return { ok: false, error: "used" };
  const { absoluteUrl } = await import("@/lib/site");
  const { appLocale, appPath } = await import("@/lib/app/copy");
  const l = appLocale(account.locale);
  try {
    const sc = await stripeCustomer(account);
    if (!sc) return { ok: false, error: "closed" };
    if (account.stripeSubId && (ent.plan === "ACTIVE" || ent.plan === "PAST_DUE")) {
      const sub = await sc.stripe.subscriptions.retrieve(account.stripeSubId);
      const item = sub.items.data[0];
      if (!item) return { ok: false, error: "stripe" };
      await sc.stripe.subscriptions.update(sub.id, { items: [{ id: item.id, price }], proration_behavior: "create_prorations", metadata: { ...sub.metadata, kind: "app" } });
      // The webhook (customer.subscription.updated) sets the tier; nothing else to do here.
      return { ok: true };
    }
    const session = await sc.stripe.checkout.sessions.create({
      mode: "subscription",
      customer: sc.customer,
      client_reference_id: account.id,
      line_items: [{ price, quantity: 1 }],
      metadata: { kind: "app", accountId: account.id, tier: "PRO_PLUS" },
      subscription_data: { metadata: { kind: "app", accountId: account.id, tier: "PRO_PLUS" } },
      locale: l === "pt" ? "pt" : l === "es" ? "es" : "en",
      success_url: absoluteUrl(`${appPath(l, "/billing")}?paid=1`),
      cancel_url: absoluteUrl(appPath(l, "/billing")),
    });
    return session.url ? { ok: true, url: session.url } : { ok: false, error: "stripe" };
  } catch (e) {
    console.error("[app] plus checkout failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "stripe" };
  }
}

const reviewSchema = z.object({ kind: z.enum(["CV", "APPLICATION"]), cvVersionId: z.string().max(191).nullable(), jobUrl: z.string().trim().max(500).nullable(), note: z.string().trim().max(2000).nullable() });

/**
 * Human review request (Pro+ monthly or a HUMAN_REVIEW credit). Pro+ reviews respect the owner's monthly capacity; a credit is
 * always accepted (it was paid for) and is spent when the request is made.
 */
export async function requestHumanReview(input: z.input<typeof reviewSchema>): Promise<R> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.paid) return { ok: false, error: "not_paid" };
  const parsed = reviewSchema.safeParse(input);
  // APP-532 C QA I1: a field that does not belong to the chosen type is ignored (a CV review never carries a job link).
  const p = parsed.success ? { ...parsed, data: { ...parsed.data, jobUrl: parsed.data.kind === "CV" ? null : parsed.data.jobUrl } } : parsed;
  if (!p.success || (p.data.kind === "CV" && !p.data.cvVersionId) || (p.data.jobUrl && !/^https:\/\//.test(p.data.jobUrl))) return { ok: false, error: "invalid" };
  if (p.data.cvVersionId && !(await appDb().cvVersion.findFirst({ where: { id: p.data.cvVersionId, accountId: account.id }, select: { id: true } }))) return { ok: false, error: "invalid" };
  const month = monthKey(new Date());
  const s = await getAppSettings();
  let via: "PLUS" | "CREDIT" | null = null;
  if (ent.plus && s.plusEnabled) {
    const mine = await appDb().humanReview.count({ where: { accountId: account.id, via: "PLUS", month, status: { not: "CANCELLED" } } });
    const all = await appDb().humanReview.count({ where: { via: "PLUS", month, status: { not: "CANCELLED" } } });
    if (mine === 0 && all < (await plusCapacity())) via = "PLUS";
  }
  if (!via && (await creditBalance(account.id)).HUMAN_REVIEW > 0) via = "CREDIT";
  if (!via) return { ok: false, error: ent.plus ? "full" : "no_credit" };
  await appDb().$transaction(async (tx) => {
    const row = await tx.humanReview.create({ data: { accountId: account.id, kind: p.data.kind, via, cvVersionId: p.data.cvVersionId, jobUrl: p.data.jobUrl, note: p.data.note, month } });
    if (via === "CREDIT") await tx.proCredit.create({ data: { accountId: account.id, kind: "HUMAN_REVIEW", qty: -1, ref: row.id } });
  });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}
