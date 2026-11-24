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
import { PACKS, creditBalance, packPriceId, plusPriceId, type PackId } from "@/lib/app/plus";
import { FOUNDER_COPY, fillFounder } from "@/lib/app/copy-founder";
import { FounderInviteButton, FounderLinkForm } from "@/components/app/founder-actions";
import { founderRowFor, waitlistState } from "@/lib/pro/waitlist";
import { holdsSeat, windowState } from "@/lib/pro/window";
import { regionalPrice } from "@/lib/pro/regions";
import { PRO_NORMAL, priceForWave } from "@/lib/pro/waves";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: BILLING_COPY[appLocale((await params).locale)].title };
}

/**
 * Plan page. Free week without a card (owner decision 2026-11-11); after it the data is read-only until the person subscribes.
 * Subscribing: Stripe Checkout (APP-040) and the customer portal (APP-043), only while `app_billing_enabled` is on;
 * otherwise the page says payments open soon instead of linking to nothing.
 */
export default async function BillingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ paid?: string }> }) {
  const l = appLocale((await params).locale);
  const justPaid = (await searchParams).paid === "1";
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

/** Pro+ and packs (spec 2026-11-18 §10–11): only when their switches are on; prices from Stripe, or "soon" without one. */
async function loadExtras(accountId: string, l: string, isPlus: boolean, paid: boolean) {
  const s = await getAppSettings();
  const credits = await creditBalance(accountId);
  const hasCredits = Object.values(credits).some((n) => n > 0);
  if (!(s.plusEnabled || (s.packsEnabled && paid) || hasCredits)) return null;
  const { getStripe } = await import("@/lib/cv/stripe");
  const stripe = s.billingEnabled ? getStripe() : null;
  const show = async (id: string | null) => {
    if (!stripe || !id) return null;
    const p = await stripe.prices.retrieve(id).catch(() => null);
    return p?.unit_amount != null ? formatMoney(p.unit_amount, p.currency.toUpperCase(), l) : null;
  };
  return {
    plus: s.plusEnabled,
    plusPrice: s.plusEnabled ? await show(plusPriceId()) : null,
    isPlus,
    packs: s.packsEnabled && paid ? await Promise.all((Object.keys(PACKS) as PackId[]).map(async (id) => ({ id, price: await show(packPriceId(id)) }))) : [],
    credits,
  };
}

/**
 * Founder seat card (spec 2026-11-19 A11/A13/A14): the 3-day window countdown, a released seat, or the invite to reserve one,
 * plus "joined with another e-mail?". Null when there is nothing to say (e.g. paying at the normal price, groups full).
 */
async function founderState(account: { id: string; email: string; plan: string; trialEndsAt: Date | null; founderWindowEndsAt: Date | null; timezone: string | null }, plan: string, l: "en" | "pt" | "es", intl: string, now: Date, regional: boolean) {
  const f = FOUNDER_COPY[l];
  const [row, open, settings] = await Promise.all([founderRowFor(account), waitlistState(), getAppSettings()]);
  const money = (cents: number) => new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
  const ruled = settings.trialEmailsEnabled ? account : { ...account, trialEndsAt: null };
  const ws = windowState(ruled, row, now);
  const monthly = (p: typeof PRO_NORMAL) => money((regional ? regionalPrice(p) : p).month);
  const price = monthly(priceForWave(row?.wave));
  const openPrice = monthly(open.wave ? open.price : PRO_NORMAL);
  const paid = plan === "ACTIVE" || plan === "PAST_DUE" || plan === "CANCELED_UNTIL_END";
  if (ws.kind === "window") {
    const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" };
    let deadline: string;
    try {
      deadline = new Intl.DateTimeFormat(intl, { ...options, timeZone: account.timezone ?? "UTC" }).format(ws.endsAt);
    } catch {
      deadline = new Intl.DateTimeFormat(intl, { ...options, timeZone: "UTC" }).format(ws.endsAt);
    }
    const days = Math.max(1, Math.ceil((ws.endsAt.getTime() - now.getTime()) / 86_400_000));
    return { text: fillFounder(ws.day === 3 ? f.windowLast : f.window, { deadline, days, price }), urgent: true, invite: false, link: false };
  }
  if (ws.kind === "awaiting_notice") return { text: f.awaitingNotice, urgent: false, invite: false, link: false };
  if (ws.kind === "closing") return { text: f.closing, urgent: false, invite: false, link: false };
  if (ws.kind === "forfeited" && row?.wave) return { text: fillFounder(f.forfeited, { open: openPrice }), urgent: false, invite: false, link: false };
  if (holdsSeat(row)) return { text: fillFounder(f.holds, { price }), urgent: false, invite: false, link: false };
  if (paid || row) return null;
  // Not on the list: invite while a founder group is open (DEC-9), and offer to link a list e-mail used elsewhere (DEC-15).
  return { text: open.wave ? fillFounder(f.invite, { open: openPrice }) : null, urgent: false, invite: !!open.wave, link: true };
}
