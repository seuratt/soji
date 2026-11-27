import type { BillingV2Copy } from "./copy-billing-v2";

/**
 * Plano v2 (APP-531): which state the plan block shows, with its chip, title, one sentence and the one action. Pure, so
 * every state has a test (billing-v2.test.ts). The source of truth stays the same as the v1 page: the entitlements
 * (plan, granted, read-only), the account (trial dates, waiting list) and BillingState (the Stripe projection). The copy
 * never promises a charge, renewal or e-mail that the setup does not make (R8): a renewal is only stated when Stripe
 * confirmed an active subscription that is not set to cancel; with billing off the page says there is nothing to pay.
 */
/** Same values as the v2 Chip tones. */
export type ChipTone = "neutral" | "ok" | "warn" | "no" | "brand";

export type BillingPlan = "FREE" | "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELED_UNTIL_END";

export type BillingInput = {
  plan: BillingPlan;
  granted: boolean;
  grantEndsAt: Date | null;
  readOnly: boolean;
  /** Offered PRO ended and the account never had its own trial or subscription. */
  grantEnded: boolean;
  /** FREE, admissions open, trial never used, not granted. */
  canTrial: boolean;
  /** Trial places taken (or sign-ups closed) while `canTrial`. */
  full: boolean;
  waitlisted: boolean;
  trialUsed: boolean;
  admissionsOpen: boolean;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  /** BillingState: the confirmed Stripe projection, if any. */
  subscription: { confirmed: boolean; cancelAtPeriodEnd: boolean; amountCents: number | null; currency: string | null; periodEnd: Date | null } | null;
  /** `app_billing_enabled` and the prices exist (billingReady). */
  billingReady: boolean;
  hasCustomer: boolean;
  now: Date;
  /** Account time zone (IANA); trial days are calendar days there. */
  timeZone?: string | null;
};

export type BillingKind = "offer" | "full" | "waitlisted" | "free" | "trial" | "granted" | "readOnly" | "active" | "pastDue" | "canceled";
export type BillingAction = "trial" | "waitlist" | "manage" | null;

export type BillingView = {
  kind: BillingKind;
  chip: { label: string; tone: ChipTone };
  title: string;
  sentence: string;
  /** Second line under the sentence (what happens after, or why there is no action). */
  note: string | null;
  action: BillingAction;
  /** Show the subscribe section (only when billing is ready and the person can subscribe). */
  subscribe: boolean;
  /** Show the honest "billing is not active" line instead of a missing button. */
  billingOff: boolean;
  /** Past due / cancelled without a way to manage here: point to Help (QA I3). */
  help: boolean;
};

const DAY = 86_400_000;

/** Calendar days from today to the trial's last day, both in the account's time zone (QA M1). 0 when it has ended. */
export function trialDaysLeft(trialEndsAt: Date | null, now: Date, timeZone?: string | null): number {
  if (!trialEndsAt || trialEndsAt.getTime() <= now.getTime()) return 0;
  const day = (d: Date) => {
    let parts: string;
    try {
      parts = new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    } catch {
      parts = d.toISOString().slice(0, 10);
    }
    return Date.UTC(+parts.slice(0, 4), +parts.slice(5, 7) - 1, +parts.slice(8, 10));
  };
  return Math.max(1, Math.round((day(trialEndsAt) - day(now)) / DAY));
}

function fill(s: string, v: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
}

/**
 * @param date formats a date for the page ("26 de dezembro"), `money` formats cents in a currency ("19 €").
 */
export function billingView(i: BillingInput, c: BillingV2Copy, date: (d: Date) => string, money: (cents: number, currency: string) => string): BillingView {
  const canSubscribe = i.plan === "TRIAL" || i.readOnly || (i.plan === "FREE" && !i.granted);
  const subscribe = i.billingReady && canSubscribe;
  const billingOff = !i.billingReady && canSubscribe;
  const base = { subscribe, billingOff, help: false, note: null as string | null, action: null as BillingAction };
  const canManage = i.billingReady && i.hasCustomer;
  // A paid subscription Stripe confirmed: it wins over an offered access (QA M4), which becomes a note.
  const paidSub = !!(i.hasCustomer && i.subscription?.confirmed && (i.plan === "ACTIVE" || i.plan === "PAST_DUE" || i.plan === "CANCELED_UNTIL_END"));
  const giftNote = i.granted && i.grantEndsAt && paidSub ? fill(c.giftNote, { date: date(i.grantEndsAt) }) : null;

  if (i.granted && i.grantEndsAt && i.plan !== "PAST_DUE" && !paidSub) {
    return { ...base, subscribe: false, billingOff: false, kind: "granted", chip: { label: c.chips.granted, tone: "brand" }, title: fill(c.granted.title, { date: date(i.grantEndsAt) }), sentence: c.granted.sentence };
  }
  if (i.readOnly) {
    return { ...base, kind: "readOnly", chip: { label: c.chips.readOnly, tone: "neutral" }, title: i.grantEnded ? c.readOnly.grantTitle : c.readOnly.title, sentence: c.readOnly.sentence };
  }
  switch (i.plan) {
    case "TRIAL": {
      const days = trialDaysLeft(i.trialEndsAt, i.now, i.timeZone);
      const end = i.trialEndsAt ? date(i.trialEndsAt) : "—";
      return { ...base, kind: "trial", chip: { label: c.chips.trial, tone: "brand" }, title: c.trial.title, sentence: fill(days <= 1 ? c.trial.sentenceLast : c.trial.sentence, { days, date: end }), note: c.trial.after };
    }
    case "ACTIVE": {
      const s = i.subscription;
      const end = s?.periodEnd ?? i.currentPeriodEnd;
      // Only promise a renewal when Stripe confirmed an active subscription that is not set to cancel.
      const renews = !!(s && s.confirmed && !s.cancelAtPeriodEnd && end);
      const sentence = renews
        ? s!.amountCents != null && s!.currency
          ? fill(c.active.renews, { date: date(end!), amount: money(s!.amountCents, s!.currency) })
          : fill(c.active.renewsNoAmount, { date: date(end!) })
        : end
          ? fill(c.active.period, { date: date(end) })
          : c.active.noEnd;
      return { ...base, kind: "active", chip: { label: c.chips.active, tone: "ok" }, title: c.active.title, sentence, note: giftNote, action: canManage ? "manage" : null };
    }
    case "PAST_DUE":
      return { ...base, subscribe: false, billingOff: false, kind: "pastDue", chip: { label: c.chips.pastDue, tone: "warn" }, title: c.pastDue.title, sentence: canManage ? c.pastDue.sentence : c.pastDue.sentenceNoManage, note: giftNote, action: canManage ? "manage" : null, help: !canManage };
    case "CANCELED_UNTIL_END": {
      const end = i.subscription?.periodEnd ?? i.currentPeriodEnd;
      return { ...base, subscribe: false, billingOff: false, kind: "canceled", chip: { label: c.chips.canceled, tone: "neutral" }, title: c.canceled.title, sentence: fill(c.canceled.sentence, { date: end ? date(end) : "—" }), note: canManage ? giftNote : c.noManage, action: canManage ? "manage" : null, help: !canManage };
    }
    default:
      break;
  }
  // FREE
  if (i.canTrial && !i.full) {
    return { ...base, subscribe: false, billingOff: false, kind: "offer", chip: { label: c.chips.free, tone: "neutral" }, title: c.offer.title, sentence: c.offer.sentence, note: c.offer.note, action: "trial" };
  }
  if (i.canTrial && i.full) {
    return i.waitlisted
      ? { ...base, kind: "waitlisted", chip: { label: c.chips.waitlist, tone: "brand" }, title: c.full.joinedTitle, sentence: c.full.joined }
      : { ...base, kind: "full", chip: { label: c.chips.free, tone: "neutral" }, title: c.full.title, sentence: c.full.sentence, action: "waitlist" };
  }
  return { ...base, kind: "free", chip: { label: c.chips.free, tone: "neutral" }, title: c.free.title, sentence: c.free.sentence, note: i.trialUsed ? c.free.usedTrial : !i.admissionsOpen ? c.free.closed : null };
}
