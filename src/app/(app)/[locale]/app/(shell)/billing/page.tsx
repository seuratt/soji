import { SupportLink } from "@/components/app/support-link";
import { appDb } from "@/lib/app/db";
import { Check } from "lucide-react";
import { occupiedSeats } from "@/lib/app/seats";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { BILLING_COPY } from "@/lib/app/copy-billing";
import { getAppSettings } from "@/lib/app/settings";
import { academyVisible } from "@/lib/academy/gate";
import { CardShell } from "@/components/app/card-shell";
import { Pill } from "@/components/app/states";
import { ManageButton, PaidRefresher, StartTrialButton, SubscribeButtons, WaitlistButton } from "@/components/app/billing-actions";
import { billingReady } from "@/lib/app/stripe-app";
import { planPriceText, priceForAccount } from "@/lib/pro/account-price";
import { formatMoney } from "@/lib/app/money";
import { PlusExtras } from "@/components/app/plus-extras";
import { PLUS_COPY } from "@/lib/app/copy-plus";
import { FOUNDER_COPY } from "@/lib/app/copy-founder";
import { founderState, loadExtras } from "@/lib/app/billing-load";
import { FounderInviteButton, FounderLinkForm } from "@/components/app/founder-actions";

import { BILLING_V2_COPY } from "@/lib/app/copy-billing-v2";
import { billingView, type BillingPlan } from "@/lib/app/billing-v2";
import { BillingScreen } from "@/components/app/v2/screens/billing/billing-screen";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import type { CreditKind, PackId } from "@/lib/app/plus";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return { title: (await currentUiVersion()) === "v2" ? BILLING_V2_COPY[l].title : BILLING_COPY[l].title };
}

/**
 * Plan page. Free week without a card (owner decision 2026-11-11); after it the data is read-only until the person subscribes.
 * Subscribing: Stripe Checkout (APP-040) and the customer portal (APP-043), only while `app_billing_enabled` is on;
 * otherwise the page says payments open soon instead of linking to nothing.
 */
export default async function BillingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const search = toSearchParams(await searchParams);
  const justPaid = search.get("paid") === "1";
  const c = BILLING_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const intl = l === "pt" ? "pt-PT" : l === "es" ? "es-ES" : "en-GB";
  const date = (d: Date | null) => (d ? new Intl.DateTimeFormat(intl, { day: "numeric", month: "long" }).format(d) : "—");
  const now = new Date();
  const settings = await getAppSettings();
  const canTrial = settings.appAdmissionsOpen && ent.plan === "FREE" && !ent.granted && !account.trialUsedAt;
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
  const days = account.trialEndsAt ? Math.max(0, Math.ceil((account.trialEndsAt.getTime() - now.getTime()) / 86_400_000)) : 0;
  // UX A1: never list the Academy course while the Academy is closed.
  const academyOpen = await academyVisible();
  // Spec CV IA §9: the AI review line only once the feature exists for real (flag on).
  const cvAiOn = settings.cvAiEnabled;
  const extras = await loadExtras(account.id, l, ent.plus, ent.paid);
  const founder = await founderState(account, ent.plan, l, intl, now, group.regional);
  const features = Object.entries(c.start.features)
    .filter(([k]) => (academyOpen || k !== "f") && (cvAiOn || k !== "g"))
    .map(([, v]) => v);


  // APP-531: Plano v2 for v2 accounts (V2_PAGES.billing; development: `?v2ready=billing`). Same data and actions as v1.
  if ((await currentUiVersion()) === "v2" && pageReady("billing", search)) {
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
    const view = billingView(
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
    const pc = PLUS_COPY[l];
    return (
      <BillingScreen
        c={v}
        v1={c}
        view={view}
        features={features}
        planPrice={c.price.replace("{month}", planPriceText(group.price.month, l, "perMonth")).replace("{year}", planPriceText(group.price.year, l, "perYear"))}
        next={account.entryJobSlug ? appPath(l, "/prepare") : account.onboardingStep >= 5 ? appPath(l) : appPath(l, "/onboarding")}
        helpHref={appPath(l, "/help")}
        trialAi={cvAiOn}
        justPaid={justPaid && !(ent.paid && !ent.granted && ent.plan !== "TRIAL")}
        prices={view.subscribe && billing.ready ? { month: price(billing.prices.month), year: price(billing.prices.year) } : null}
        invoice={
          state?.invoiceAt && state.invoiceAmountCents != null && state.invoiceCurrency && state.invoiceKind
            ? { date: dateTz(state.invoiceAt), amount: formatMoney(state.invoiceAmountCents, state.invoiceCurrency, l), kind: state.invoiceKind as keyof typeof v.invoice.kinds }
            : null
        }
        founder={founder ? { c: FOUNDER_COPY[l], ...founder } : null}
        extras={
          extras
            ? {
                c: pc,
                plus: extras.plus,
                plusPrice: extras.plusPrice,
                isPlus: extras.isPlus,
                packs: extras.packs.map((p) => ({ id: p.id, name: pc.pack[p.id as PackId].name, body: pc.pack[p.id as PackId].body, price: p.price })),
                credits: (Object.entries(extras.credits) as [CreditKind, number][]).filter(([, n]) => n > 0).map(([k, n]) => ({ label: pc.credit[k], n })),
              }
            : null
        }
      />
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.sub}</p>
        <SupportLink locale={l} className="mt-2" />
      </div>

      <CardShell title={c.current} action={<Pill tone={ent.paid ? "brand" : "neutral"}>{c.plans[ent.granted ? "GRANTED" : ent.plan]}</Pill>}>
        {canTrial && !full && (
          <div className="grid gap-3">
            <h2 className="text-lg font-semibold">{c.start.title}</h2>
            {/* UX B1: the price is visible up front, not in small print at the end. */}
            <p className="text-2xl font-semibold tracking-tight">{planPrice}</p>
            <p className="text-sm text-muted-foreground">{c.start.body}</p>
            <ul className="grid gap-1.5 text-sm">
              {features.map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <Check className="size-4 text-brand" aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <div className="mt-1">
              <StartTrialButton c={c} next={account.entryJobSlug ? appPath(l, "/prepare") : account.onboardingStep >= 5 ? appPath(l) : appPath(l, "/onboarding")} />
            </div>
            <p className="text-xs text-muted-foreground">
              {c.start.note}
            </p>
          </div>
        )}
        {canTrial && full && (
          <div className="grid gap-3">
            <h2 className="text-lg font-semibold">{c.full.title}</h2>
            <p className="text-sm text-muted-foreground">{account.waitlistAt ? c.full.joined : c.full.body}</p>
            {!account.waitlistAt && (
              <div>
                <WaitlistButton c={c} />
              </div>
            )}
          </div>
        )}
        {ent.plan === "TRIAL" && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">{c.trial.title}</h2>
            <p className="text-sm">{c.trial.left.replace("{days}", String(days)).replace("{date}", date(account.trialEndsAt))}</p>
            <p className="text-sm text-muted-foreground">{c.trial.body}</p>
            {cvAiOn && <p className="text-sm text-muted-foreground">{c.trial.ai}</p>}
          </div>
        )}
        {ent.granted && ent.grantEndsAt && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">{c.granted.title.replace("{date}", date(ent.grantEndsAt))}</h2>
            <p className="text-sm text-muted-foreground">{c.granted.body}</p>
          </div>
        )}
        {ent.readOnly && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">{grantEnded ? c.grantEnded.title : c.ended.title}</h2>
            <p className="text-sm text-muted-foreground">{grantEnded ? c.grantEnded.body : c.ended.body}</p>
          </div>
        )}
        {justPaid && !(ent.paid && !ent.granted && ent.plan !== "TRIAL") && <PaidRefresher c={c} />}
        {ent.plan === "ACTIVE" && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">{c.active.title}</h2>
            <p className="text-sm text-muted-foreground">{c.active.until.replace("{date}", date(account.currentPeriodEnd))}</p>
          </div>
        )}
        {ent.plan === "PAST_DUE" && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold text-destructive">{c.pastDue.title}</h2>
            <p className="text-sm text-muted-foreground">{c.pastDue.body}</p>
          </div>
        )}
        {ent.plan === "CANCELED_UNTIL_END" && (
          <div className="grid gap-2">
            <h2 className="text-lg font-semibold">{c.canceled.title}</h2>
            <p className="text-sm text-muted-foreground">{c.canceled.body.replace("{date}", date(account.currentPeriodEnd))}</p>
          </div>
        )}
        {ent.paid && !ent.granted && ent.plan !== "TRIAL" && account.stripeCustomerId && billing.ready && (
          <div>
            <ManageButton c={c} />
          </div>
        )}
      </CardShell>

      {founder && (
        <CardShell title={FOUNDER_COPY[l].title}>
          <div className="grid gap-3">
            {founder.text && <p className={founder.urgent ? "text-sm font-medium" : "text-sm text-muted-foreground"}>{founder.text}</p>}
            {founder.invite && <FounderInviteButton c={FOUNDER_COPY[l]} />}
            {founder.link && <FounderLinkForm c={FOUNDER_COPY[l]} />}
          </div>
        </CardShell>
      )}

      {!group.closing && (ent.plan === "TRIAL" || ent.readOnly || (ent.plan === "FREE" && billing.ready)) && (
        <CardShell title={c.pay.title} subtitle={billing.ready ? undefined : planPrice}>
          {billing.ready ? (
            <div className="grid gap-3">
              <SubscribeButtons c={c} month={price(billing.prices.month)} year={price(billing.prices.year)} />
              <p className="text-xs text-muted-foreground">{c.pay.secure}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{c.pay.soon}</p>
          )}
        </CardShell>
      )}

      {extras && <PlusExtras c={PLUS_COPY[l]} {...extras} />}
    </div>
  );
}
