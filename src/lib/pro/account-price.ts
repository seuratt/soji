import { appDb } from "@/lib/app/db";
import { formatMoney } from "@/lib/app/money";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import type { AppLocale } from "@/lib/app/copy";
import { headers } from "next/headers";
import type { WindowAccount } from "./window";
import { groupPriceFor } from "./waitlist";
import { countryFromHeaders, regionalEligible, regionalPrice } from "./regions";

/**
 * The price an account pays at checkout: its founder group (or the normal price), halved when the profile country and the
 * request's IP country are in the regional list (owner decision 2026-11-13). A founder past the 3-day window after the free
 * week pays the group open now (spec 2026-11-19 §5).
 */
export async function priceForAccount(acc: WindowAccount & { id: string; email: string }, now = new Date()) {
  const [group, profile, h] = await Promise.all([groupPriceFor(acc, now), appDb().proProfile.findUnique({ where: { accountId: acc.id }, select: { country: true } }).catch(() => null), headers()]);
  const requestCountry = countryFromHeaders(h);
  const regional = regionalEligible(profile?.country, requestCountry);
  return { ...group, regional, hasCountry: Boolean(profile?.country || requestCountry), price: regional ? regionalPrice(group.price) : group.price };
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
