import { appDb } from "@/lib/app/db";
import { formatMoney } from "@/lib/app/money";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import type { AppLocale } from "@/lib/app/copy";
import { headers } from "next/headers";
import type { WindowAccount } from "./window";
import { groupPriceFor } from "./waitlist";
import { countryFromHeaders, regionalEligible, regionalPrice } from "./regions";
import { ONDA_B_PRICE } from "./onda-b";
import { ondaBFor } from "./onda-b-server";

/**
 * The price an account pays at checkout: its founder group (or the normal price), halved when the profile country and the
 * request's IP country are in the regional list (owner decision 2026-11-13). A founder past the 3-day window after the free
 * week pays the group open now (spec 2026-11-19 §5).
 */
export async function priceForAccount(acc: WindowAccount & { id: string; email: string }, now = new Date()) {
  const [group, profile, h, b] = await Promise.all([groupPriceFor(acc, now), appDb().proProfile.findUnique({ where: { accountId: acc.id }, select: { country: true } }).catch(() => null), headers(), ondaBFor(acc).catch(() => ({ on: false }))]);
  const requestCountry = countryFromHeaders(h);
  const hasCountry = Boolean(profile?.country || requestCountry);
  // Onda B (Pedro 2026-12-13): one price for every country and both founder groups: 19 €/month, 45 €/3 months, 190 €/year.
  if (b.on) return { ...group, regional: false, hasCountry, ondaB: true as const, price: { month: ONDA_B_PRICE.month, year: ONDA_B_PRICE.year, quarter: ONDA_B_PRICE.quarter } };
  const regional = regionalEligible(profile?.country, requestCountry);
  return { ...group, regional, hasCountry, ondaB: false as const, price: regional ? regionalPrice(group.price) : group.price };
}

export function planPriceText(cents: number, locale: AppLocale, period: "perMonth" | "perYear") {
  const amount = formatMoney(cents, "EUR", locale).replace(/[.,]00(?=\D*$)/, "");
  return BILLING_COPY[locale].pay[period].replace("{price}", amount);
}

export async function trialPreviewPrice(account: Parameters<typeof priceForAccount>[0], locale: AppLocale) {
  const copy = BILLING_COPY[locale].start;
  const quote = await priceForAccount(account).catch(() => null);
  if (!quote?.hasCountry) return { cta: copy.checkPrice, note: copy.card };
  return { cta: copy.cta, note: copy.after.replace("{price}", planPriceText(quote.price.month, locale, "perMonth")) };
}
