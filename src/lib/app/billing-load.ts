import { getAppSettings, publicLaunchLive } from "@/lib/app/settings";
import { formatMoney } from "@/lib/app/money";
import { PACKS, creditBalance, packPriceId, plusPriceId, type PackId } from "@/lib/app/plus";
import { FOUNDER_COPY, fillFounder } from "@/lib/app/copy-founder";
import { founderRowFor, waitlistState } from "@/lib/pro/waitlist";
import { holdsSeat, windowState } from "@/lib/pro/window";
import { bonusDeadlineText, bonusPromised } from "./founder-bonus";
import { regionalPrice } from "@/lib/pro/regions";
import { PRO_NORMAL, priceForWave } from "@/lib/pro/waves";
import { ONDA_B_PRICE } from "@/lib/pro/onda-b";

/**
 * Plan page loaders shared by the v1 page and Plano v2 (APP-531): Pro+ and packs, and the founder seat state.
 * Moved unchanged from billing/page.tsx; they only read Stripe prices while `app_billing_enabled` is on.
 */
/** Pro+ and packs (spec 2026-11-18 §10–11): only when their switches are on; prices from Stripe, or "soon" without one. */
/** `paid`: the packs are listed (paid plans; with Onda B also the free plan, for the AI-preparation packs only). */
export async function loadExtras(accountId: string, l: string, isPlus: boolean, paid: boolean, prepOnly = false) {
  const s = await getAppSettings();
  const credits = await creditBalance(accountId);
  const hasCredits = Object.values(credits).some((n) => n > 0);
  if (!(s.plusEnabled || (s.packsEnabled && paid) || hasCredits)) return null;
  const { getStripe } = await import("@/lib/cv/stripe");
  const stripe = s.billingEnabled ? getStripe() : null;
  const cents: Record<string, number> = {};
  const show = async (id: string | null, key?: string) => {
    if (!stripe || !id) return null;
    const p = await stripe.prices.retrieve(id).catch(() => null);
    if (key && p?.unit_amount != null) cents[key] = p.unit_amount;
    return p?.unit_amount != null ? formatMoney(p.unit_amount, p.currency.toUpperCase(), l) : null;
  };
  return {
    plus: s.plusEnabled,
    plusPrice: s.plusEnabled ? await show(plusPriceId()) : null,
    isPlus,
    packs: s.packsEnabled && paid ? await Promise.all((Object.keys(PACKS) as PackId[]).filter((id) => !prepOnly || id.startsWith("prep")).map(async (id) => ({ id, price: await show(packPriceId(id), id) }))) : [],
    /** Pack amounts in cents (for the per-preparation price of Onda B). */
    cents,
    credits,
  };
}

/**
 * Founder seat card (spec 2026-11-19 A11/A13/A14): the 3-day window countdown, a released seat, or the invite to reserve one,
 * plus "joined with another e-mail?". Null when there is nothing to say (e.g. paying at the normal price, groups full).
 */
export async function founderState(account: { id: string; email: string; plan: string; trialEndsAt: Date | null; trialUsedAt?: Date | null; founderWindowEndsAt: Date | null; timezone: string | null }, plan: string, l: "en" | "pt" | "es", intl: string, now: Date, regional: boolean, ondaB = false) {
  const f = FOUNDER_COPY[l];
  const [row, open, settings] = await Promise.all([founderRowFor(account), waitlistState(), getAppSettings()]);
  const money = (cents: number) => new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  const ruled = settings.trialEmailsEnabled ? account : { ...account, trialEndsAt: null };
  const ws = windowState(ruled, row, now);
  // Onda B: one price for every group and country (19 €).
  const monthly = (p: typeof PRO_NORMAL) => money(ondaB ? ONDA_B_PRICE.month : (regional ? regionalPrice(p) : p).month);
  const price = monthly(priceForWave(row?.wave));
  const openPrice = monthly(open.wave ? open.price : PRO_NORMAL);
  const paid = plan === "ACTIVE" || plan === "PAST_DUE" || plan === "CANCELED_UNTIL_END";
  // APP-555 (D4/D5): group-1 seats saved until 30/11 get the free month on the first payment; say so while it is still to come.
  // I2 (fix round 1): the promise always carries its condition, with the person's own deadline.
  const bonus = holdsSeat(row) && bonusPromised(row, account, now, ondaB)
    ? fillFounder(f.bonus.plan, { deadline: bonusDeadlineText(account, l, account.timezone, f.bonus.deadlineGeneric) })
    : row?.bonusRemovedAt ? f.bonus.removed : row?.bonusAppliedAt && paid ? f.bonus.applied : null;
  if (ws.kind === "window") {
    const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" };
    let deadline: string;
    try {
      deadline = new Intl.DateTimeFormat(intl, { ...options, timeZone: account.timezone ?? "UTC" }).format(ws.endsAt);
    } catch {
      deadline = new Intl.DateTimeFormat(intl, { ...options, timeZone: "UTC" }).format(ws.endsAt);
    }
    const days = Math.max(1, Math.ceil((ws.endsAt.getTime() - now.getTime()) / 86_400_000));
    return { text: fillFounder(ws.day === 3 ? f.windowLast : f.window, { deadline, days, price }), urgent: true, invite: false, link: false, bonus };
  }
  if (ws.kind === "awaiting_notice") return { text: f.awaitingNotice, urgent: false, invite: false, link: false, bonus };
  if (ws.kind === "closing") return { text: f.closing, urgent: false, invite: false, link: false, bonus: null };
  if (ws.kind === "forfeited" && row?.wave) return { text: fillFounder(f.forfeited, { open: openPrice }), urgent: false, invite: false, link: false, bonus };
  if (holdsSeat(row)) return { text: fillFounder(f.holds, { price }), urgent: false, invite: false, link: false, bonus };
  if (paid || row) return null;
  // Not on the list: invite while a founder group is open (DEC-9), and offer to link a list e-mail used elsewhere (DEC-15).
  // Public launch (Pedro 2026-12-07): no more founder seats for new people, so no invite; linking a list e-mail stays.
  const offer = open.wave && !publicLaunchLive(settings);
  return { text: offer ? fillFounder(f.invite, { open: openPrice }) : null, urgent: false, invite: !!offer, link: true, bonus: null };
}
