import { ondaCFor } from "@/lib/app/onda-c-server";
import { ONDA_C_COPY } from "@/lib/app/copy-onda-c";
import { appDb } from "@/lib/app/db";
import { trialOfferedFor } from "@/lib/pro/onda-b-server";
import type { BillingView } from "@/lib/app/billing-v2";
import { ondaBBilling, packUnitText, type OndaBBilling } from "@/lib/pro/onda-b-billing";
import { cookies } from "next/headers";
import { PLAN_INTENT_COOKIE, parsePlanIntent } from "@/lib/pro/plan-intent";
import { occupiedSeats } from "@/lib/app/seats";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { getAppSettings } from "@/lib/app/settings";
import { academyVisible } from "@/lib/academy/gate";
import { billingReady } from "@/lib/app/stripe-app";
import { planPriceText, priceForAccount } from "@/lib/pro/account-price";
import { formatMoney } from "@/lib/app/money";
import { PLUS_COPY } from "@/lib/app/copy-plus";
import { getAiCredits } from "@/app/actions/app-credits";
import { FOUNDER_COPY } from "@/lib/app/copy-founder";
import { founderState, loadExtras } from "@/lib/app/billing-load";

import { BILLING_V2_COPY } from "@/lib/app/copy-billing-v2";
import { billingView, type BillingPlan } from "@/lib/app/billing-v2";
import { BillingScreen } from "@/components/app/v2/screens/billing/billing-screen";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import type { CreditKind, PackId } from "@/lib/app/plus";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return { title: BILLING_V2_COPY[l].title };
}

/**
 * Plan page. Free week without a card (owner decision 2026-11-11); after it the data is read-only until the person subscribes.
 * Subscribing: Stripe Checkout (APP-040) and the customer portal (APP-043), only while `app_billing_enabled` is on;
 * otherwise the page says payments open soon instead of linking to nothing.
 */
/** Onda B: a running 7-day pass is said as the pass ("Passe de 7 dias · até 20 dez · não renova"), not as offered Pro. */
function passView(view: BillingView, b: OndaBBilling | null): BillingView {
  if (!b?.pass || view.kind !== "granted") return view;
  return { ...view, chip: { label: b.pass.chip, tone: "brand" }, title: b.pass.title, sentence: b.pass.body, subscribe: false };
}

export default async function BillingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const search = toSearchParams(await searchParams);
  const justPaid = search.get("paid") === "1";
  // /pro v3: yearly first when the person picked it on /pro (link or the cookie kept at sign-up).
  const preferYear = parsePlanIntent(search.get("plan")) === "year" || parsePlanIntent((await cookies()).get(PLAN_INTENT_COOKIE)?.value) === "year";
  const c = BILLING_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const intl = l === "pt" ? "pt-PT" : l === "es" ? "es-ES" : "en-GB";
  const now = new Date();
  const settings = await getAppSettings();
  // Onda B: accounts created after the switch get no free week (the pass replaces it).
  const canTrial = settings.appAdmissionsOpen && ent.plan === "FREE" && !ent.granted && !account.trialUsedAt && (await trialOfferedFor(account));
  // Offered PRO that has ended (APP-136), and the account never had its own free week or subscription.
  const grantEnded = !ent.paid && !!account.proGrantEndsAt && account.proGrantEndsAt <= now && !account.trialUsedAt;
  let full = false;
  if (canTrial) {
    const seats = await occupiedSeats(appDb(), now, settings.trialEmailsEnabled);
    full = !settings.signupOpen || seats.size >= settings.seatCap;
  }
  // The person sees the price of their group (founders 19/190, group 2 24/240, else 29/290).
  const group = await priceForAccount(account, now);
  const planPrice = c.price.replace("{month}", planPriceText(group.price.month, l, "perMonth")).replace("{year}", planPriceText(group.price.year, l, "perYear"));
  const billing = await billingReady(group.price);
  const price = (p: { unit_amount: number | null; currency: string } | null) => (p?.unit_amount != null ? formatMoney(p.unit_amount, p.currency.toUpperCase(), l).replace(/[.,]00(?=\D*$)/, "") : null);
  // UX A1: never list the Academy course while the Academy is closed.
  const academyOpen = await academyVisible();
  // Spec CV IA §9: the AI review line only once the feature exists for real (flag on).
  const cvAiOn = settings.cvAiEnabled;
  const extras = await loadExtras(account.id, l, ent.plus, ent.paid || group.ondaB, !ent.paid && group.ondaB);
  const founder = await founderState(account, ent.plan, l, intl, now, group.regional, group.ondaB);
  const features = Object.entries(c.start.features)
    .filter(([k]) => (academyOpen || k !== "f") && (cvAiOn || k !== "g"))
    .map(([, v]) => v);

  // APP-531: Plano v2.
  const v = BILLING_V2_COPY[l];
  // Dates in the account's time zone, with the year when it is not the current one (QA M2).
  const tz = (() => {
    try {
      new Intl.DateTimeFormat(intl, { timeZone: account.timezone ?? "UTC" });
      return account.timezone ?? "UTC";
    } catch {
      return "UTC";
    }
  })();
  const yearOf = (d: Date) => new Intl.DateTimeFormat("en", { timeZone: tz, year: "numeric" }).format(d);
  const dateTz = (d: Date) => new Intl.DateTimeFormat(intl, { timeZone: tz, day: "numeric", month: "long", ...(yearOf(d) !== yearOf(now) ? { year: "numeric" as const } : {}) }).format(d);
  const state = await appDb().billingState.findUnique({ where: { accountId: account.id } }).catch(() => null);
  const baseView = billingView(
    {
      plan: ent.plan as BillingPlan,
      granted: ent.granted,
      grantEndsAt: ent.grantEndsAt ?? null,
      readOnly: ent.readOnly,
      grantEnded,
      canTrial,
      full,
      waitlisted: !!account.waitlistAt,
      trialUsed: !!account.trialUsedAt,
      admissionsOpen: settings.appAdmissionsOpen,
      trialEndsAt: account.trialEndsAt,
      currentPeriodEnd: account.currentPeriodEnd,
      subscription: state
        ? { confirmed: state.syncState === "CONFIRMED", cancelAtPeriodEnd: state.cancelAtPeriodEnd, amountCents: state.amountCents, currency: state.currency, periodEnd: state.periodEnd }
        : null,
      billingReady: billing.ready && !group.closing,
      hasCustomer: !!account.stripeCustomerId,
      now,
      timeZone: account.timezone,
    },
    v,
    dateTz,
    (cents, cur) => formatMoney(cents, cur, l),
  );
  // Onda C: a paused subscription is neither "trial ended" nor something to buy again: say it is paused and until when.
  const pc0 = ONDA_C_COPY[l].pause;
  const view = ent.paused && ent.pausedUntil
    ? { ...baseView, subscribe: false, billingOff: false, kind: "active" as const, chip: { label: pc0.chip, tone: "neutral" as const }, title: pc0.cardTitle, sentence: pc0.cardBody.replace("{date}", dateTz(ent.pausedUntil)), note: null, action: null, help: false }
    : baseView;
  // APP-555 r3: invite days added to the next renewal (from the invites, never from Stripe's "trialing" alone).
  const inviteDays = ent.paid && !ent.granted
    ? ((await import("@/lib/app/founder-bonus").then((m) => m.extensionInfoFor([{ id: account.id, email: account.email, subscriptionId: state?.subscriptionId ?? account.stripeSubId, periodEnd: state?.periodEnd ?? account.currentPeriodEnd }]))).get(account.id)?.inviteDays ?? 0)
    : 0;
  const inviteNote = inviteDays > 0 && account.currentPeriodEnd
    ? { title: v.inviteDays.title.replace("{days}", String(inviteDays)), body: v.inviteDays.body.replace("{days}", String(inviteDays)).replace("{date}", dateTz(account.currentPeriodEnd)) }
    : null;
  const pc = PLUS_COPY[l];
  const aiLeft = extras ? ((await getAiCredits())?.left ?? 0) : 0;
  // Onda B: the 4 plans with the old price struck through (Pedro 2026-12-13), the refund guarantee and the pass state.
  const ondaB = group.ondaB && !ent.paused ? await ondaBBilling({ l, intl, anchor: settings.ondaBAnchor, ready: billing.ready && !group.closing, prices: billing.prices, canBuy: !(ent.paid && !ent.granted && ent.plan !== "TRIAL"), account, dateTz, now }) : null;
  return (
    <BillingScreen
      c={v}
      v1={c}
      view={passView(view, ondaB)}
      features={features}
      planPrice={planPrice}
      next={account.entryJobSlug ? appPath(l, "/prepare") : account.onboardingStep >= 5 ? appPath(l) : appPath(l, "/onboarding")}
      helpHref={appPath(l, "/help")}
      ondaB={ondaB}
      pause={
        (await ondaCFor(account)) && ent.plan === "ACTIVE" && account.stripeSubId
          ? { c: ONDA_C_COPY[l].pause, until: ent.paused && ent.pausedUntil ? new Intl.DateTimeFormat(l === "en" ? "en-GB" : l === "es" ? "es-ES" : "pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: account.timezone || "Europe/Lisbon" }).format(ent.pausedUntil) : null }
          : null
      }
      trialAi={cvAiOn}
      preferYear={preferYear}
      justPaid={(justPaid && !(ent.paid && !ent.granted && ent.plan !== "TRIAL")) || (search.get("pass") === "1" && !ent.granted)}
      prices={view.subscribe && billing.ready ? { month: price(billing.prices.month), year: price(billing.prices.year) } : null}
      invoice={
        state?.invoiceAt && state.invoiceAmountCents != null && state.invoiceCurrency && state.invoiceKind
          ? { date: dateTz(state.invoiceAt), amount: formatMoney(state.invoiceAmountCents, state.invoiceCurrency, l), kind: state.invoiceKind as keyof typeof v.invoice.kinds }
          : null
      }
      founder={founder ? { c: FOUNDER_COPY[l], ...founder } : null}
      inviteNote={inviteNote}
      extras={
        extras
          ? {
              c: pc,
              plus: extras.plus,
              plusPrice: extras.plusPrice,
              isPlus: extras.isPlus,
              packs: extras.packs.map((p) => ({ id: p.id, name: pc.pack[p.id as PackId].name, body: pc.pack[p.id as PackId].body, price: p.price, unit: group.ondaB ? packUnitText(p.id, extras.cents, l, intl) : null })),
              // Pedro 14/12: AI packs show as ONE credits number (the same as the ✦ counter); other credits keep their own rows.
              credits: [
                ...(aiLeft > 0 ? [{ label: pc.aiCredits, n: aiLeft }] : []),
                ...(Object.entries(extras.credits) as [CreditKind, number][])
                  .filter(([k, n]) => n > 0 && k !== "JOB_PREP" && k !== "CV_REVIEW")
                  .map(([k, n]) => ({ label: pc.credit[k], n })),
              ],
            }
          : null
      }
    />
  );
}
