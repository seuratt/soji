import "server-only";
import type Stripe from "stripe";
import { appDb } from "@/lib/app/db";
import { getPassPrice } from "@/lib/app/stripe-app";
import { ONDA_B_PRICE, ONDA_B_PLANS, eur, packUnit, perMonth, savedPct, wasPrice, type OndaBPlan } from "./onda-b";
import { ONDA_B_APP, fillB, ondaBSiteCopy } from "./onda-b-copy";

export type OndaBPlanRow = {
  plan: OndaBPlan;
  name: string;
  unit: string;
  note: string;
  price: string;
  was: string | null;
  wasLabel: string | null;
  save: string | null;
  /** The Stripe price exists and payments are on: the row can be bought. */
  buyable: boolean;
};

export type OndaBBilling = {
  title: string;
  lead: string;
  rows: OndaBPlanRow[];
  guarantee: string;
  applyFree: string;
  buyPass: string;
  subscribe: string;
  /** A running 7-day pass: "Até 20 de dezembro. Não renova." */
  pass: { title: string; body: string; chip: string } | null;
};

/**
 * The Plano page's Onda B block: the pass, monthly, quarterly and yearly plans with the old price struck through (except
 * the pass, which has no old price), each buyable only when its Stripe price exists and payments are on.
 */
export async function ondaBBilling(i: {
  l: "en" | "pt" | "es";
  intl: string;
  anchor: boolean;
  ready: boolean;
  prices: { month: Stripe.Price | null; year: Stripe.Price | null; quarter?: Stripe.Price | null };
  /** False while a real subscription runs (nothing to sell). */
  canBuy: boolean;
  account: { id: string; proGrantEndsAt: Date | null };
  dateTz: (d: Date) => string;
  now: Date;
}): Promise<OndaBBilling | null> {
  const site = ondaBSiteCopy(i.l);
  const app = ONDA_B_APP[i.l];
  const pass = i.ready && i.canBuy ? await getPassPrice(ONDA_B_PRICE.pass).catch(() => null) : null;
  const has: Record<OndaBPlan, boolean> = { pass: !!pass, month: !!i.prices.month, quarter: !!i.prices.quarter, year: !!i.prices.year };
  const rows = ONDA_B_PLANS.map((plan): OndaBPlanRow => {
    const was = wasPrice(plan, i.anchor);
    const pm = perMonth(plan);
    const pct = savedPct(plan);
    return {
      plan,
      name: site.plans[plan].name,
      unit: site.plans[plan].unit,
      note: fillB(site.plans[plan].note, { perMonth: pm ? eur(pm, i.intl) : "" }),
      price: eur(ONDA_B_PRICE[plan], i.intl),
      was: was ? eur(was, i.intl) : null,
      wasLabel: was ? fillB(site.was, { was: eur(was, i.intl) }) : null,
      save: was && pct ? fillB(site.save, { pct }) : null,
      buyable: i.ready && i.canBuy && has[plan],
    };
  });
  const passGrant = i.account.proGrantEndsAt && i.account.proGrantEndsAt > i.now
    ? await appDb().proGrant.findFirst({ where: { accountId: i.account.id, origin: "PASS", revokedAt: null, endsAt: { gt: i.now } }, orderBy: { endsAt: "desc" }, select: { endsAt: true } }).catch(() => null)
    : null;
  return {
    title: app.billing.title,
    lead: app.billing.lead,
    rows: i.canBuy ? rows : [],
    guarantee: site.guarantee,
    applyFree: site.applyFree,
    buyPass: site.buyPass,
    subscribe: site.subscribe,
    pass: passGrant ? { title: app.billing.passActive, body: fillB(app.billing.passUntil, { date: i.dateTz(passGrant.endsAt) }), chip: site.plans.pass.name } : null,
  };
}

/** Packs: the honest anchor is the price per preparation ("1,19 € cada · poupas 27 %" on the pack of 10). */
export function packUnitText(id: string, cents: Record<string, number>, l: "en" | "pt" | "es", intl: string): string | null {
  if (id !== "prep3" && id !== "prep10") return null;
  if (cents.prep3 == null || cents.prep10 == null) return null;
  const u = packUnit({ prep3: cents.prep3, prep10: cents.prep10 });
  const b = ONDA_B_APP[l].billing;
  const each = fillB(b.packUnit, { price: eur(id === "prep3" ? u.prep3 : u.prep10, intl) });
  return id === "prep10" && u.save10 > 0 ? `${each} · ${fillB(b.packSave, { pct: u.save10 })}` : each;
}
