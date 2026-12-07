import { createHmac, randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type Stripe from "stripe";
import { afterStripeCommit, appDb, stripeTransaction, usingAppPostgres } from "@/lib/app/db";
import { getAppSettings, type AppSettings } from "@/lib/app/settings";
import { lockGrantAccount } from "@/lib/app/pro-grant";
import { isDeviceHash, REFERRAL_COOKIE } from "@/lib/app/gamification/invite-cookie";
import type { ExtStripe, ExtRow } from "@/lib/app/subscription-extensions";
import {
  INVITE_MONTHS,
  inviteRowState,
  isReferralCode,
  monthStart,
  monthsSummary,
  normalizeEmail,
  paymentDecision,
  qualifyingInvoice,
  readSignals,
  REFERRAL_MONTHLY_LIMIT,
  voidDecision,
  withSignal,
  type InviteRowState,
} from "./rules";

/**
 * SOJI App invites · server side (spec ESPECIFICACAO_CONVITES_2026-12-07). Reuses the APP-554 phase-2 tables and cookie.
 *
 * Switch `app_invites` (off by default, independent of the gamification):
 *   - off → nothing anywhere: no menu entry, no Hoje card, no page (404), no attribution at sign-up, no reward on payment;
 *   - on with billing off → the menu entry and the page exist and say invites start with the launch; nothing else runs;
 *   - on with billing on ("live") → links, attribution, rewards.
 *
 * Reward (1 free month for the inviter) on the invited account's first paid invoice (`invoice.paid`, amount > 0), decided
 * inside the Stripe webhook's transaction with the inviter's row locked (monthly limit, same IP/device). The month then goes
 * through the subscription extension ledger (subscription-extensions.ts, the same path as the founder free month), after the
 * webhook commits: on the inviter's next renewal if they pay now, otherwise kept and applied when they start paying.
 * Every step writes a SubEvent on the inviter (INVITE_EARNED / INVITE_APPLIED / INVITE_VOIDED / INVITE_KEPT) for the admin.
 */

// ── Switch ────────────────────────────────────────────────────────────────────────────────────────────────────────

export type InvitesMode = "off" | "launch" | "live";

/** Pure: the mode from the settings (dev only: `?invites=on|off` overrides for one request, for QA and screenshots). */
export function invitesMode(s: Pick<AppSettings, "appInvites" | "billingEnabled">, opts: { query?: string | null; env?: string } = {}): InvitesMode {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && opts.query === "off") return "off";
  if (env === "development" && opts.query === "on") return "live";
  if (!s.appInvites) return "off";
  return s.billingEnabled ? "live" : "launch";
}

async function devQuery(): Promise<string | null> {
  if (process.env.NODE_ENV !== "development") return null;
  try {
    const { headers } = await import("next/headers");
    const p = (await headers()).get("x-app-path") ?? "";
    const i = p.indexOf("?");
    return i < 0 ? null : new URLSearchParams(p.slice(i + 1)).get("invites");
  } catch {
    return null;
  }
}

async function settingsOf(settings?: AppSettings) {
  if (settings) return settings;
  const { appSettingsCached } = await import("@/lib/app/gamification/service");
  return appSettingsCached().catch(() => getAppSettings());
}

export async function invitesModeNow(settings?: AppSettings): Promise<InvitesMode> {
  return invitesMode(await settingsOf(settings), { query: await devQuery() });
}

/** Links, attribution and rewards run only "live" (switch and billing on). */
export async function invitesOn(settings?: AppSettings) {
  return (await invitesModeNow(settings)) === "live";
}

// ── Codes and attribution ─────────────────────────────────────────────────────────────────────────────────────────

let warnedNoSecret = false;
/** The HMAC key. Rotating AUTH_SECRET while invites are live breaks every stored hash (see the runbook). */
function secret(): string | null {
  const s = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || process.env.CRON_SECRET || null;
  if (!s && !warnedNoSecret) {
    // QA F4: never throw (invoice.paid must go through); no values in the log.
    warnedNoSecret = true;
    console.warn("[app] invite: no signing secret configured; invite signals are skipped");
  }
  return s;
}
/**
 * Stable HMAC of a signal (IP, device id, card fingerprint, Stripe customer, normalised e-mail): comparable, not reversible;
 * the raw value is never stored. Without a signing secret the signal is skipped (null), never an error.
 */
export const signalHash = (kind: "ip" | "device" | "card" | "customer" | "email", value: string | null | undefined) => {
  if (!value) return null;
  const key = secret();
  return key ? createHmac("sha256", `${key}:ref-${kind}`).update(value).digest("hex") : null;
};
/** HMAC of the normalised e-mail (round 3, QA M1): "+tag" and Gmail-dots variants of one mailbox hash the same. */
export const emailHash = (email: string | null | undefined) => signalHash("email", normalizeEmail(email));
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** "Copiar link": the code (created once) and the inviter's hashed signals for the same-person check. */
export async function ensureInviteCode(accountId: string, signals: { ip: string | null; device: string | null }): Promise<string> {
  const ip = signalHash("ip", signals.ip);
  const device = signalHash("device", signals.device);
  const found = await appDb().proReferralCode.findUnique({ where: { accountId } });
  if (found) {
    await appDb().proReferralCode.update({ where: { accountId }, data: { signals: withSignal(readSignals(found.signals), ip, device) } });
    return found.code;
  }
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const r = await appDb().proReferralCode.createMany({ data: [{ accountId, code, signals: withSignal({ ip: [], device: [] }, ip, device) }], skipDuplicates: true });
    if (r.count) return code;
    const again = await appDb().proReferralCode.findUnique({ where: { accountId } });
    if (again) return again.code;
  }
  throw new Error("could not create an invite code");
}

/** The invite cookie of this request (set by the proxy on the invite landing), for any sign-up path. */
export async function inviteCodeFromCookie(): Promise<string | null> {
  try {
    const { cookies } = await import("next/headers");
    const v = (await cookies()).get(REFERRAL_COOKIE)?.value ?? null;
    return isReferralCode(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Sign-up with an invite code (form field, or the landing cookie for Supabase Auth and social sign-up): PENDING with the
 * hashed signals. Only live. One row per invited account (the first code wins); the inviter's own account never.
 * Returns whether the account is now attributed (so the cookie can be cleared).
 */
export async function recordReferralSignup(inviteeId: string, ref: unknown, signals: { ip: string | null; device: string | null; deviceHash?: string | null }, settings?: AppSettings): Promise<boolean> {
  if (!isReferralCode(ref) || !(await invitesOn(settings))) return false;
  const code = await appDb().proReferralCode.findUnique({ where: { code: ref } });
  if (!code || code.accountId === inviteeId) return false;
  const friend = await appDb().academyLearner.findUnique({ where: { id: inviteeId }, select: { email: true } });
  await appDb().proReferral.createMany({
    data: [{ accountId: code.accountId, inviteeId, ipHash: signalHash("ip", signals.ip), deviceHash: isDeviceHash(signals.deviceHash) ? signals.deviceHash : signalHash("device", signals.device), emailHash: emailHash(friend?.email), status: "PENDING" }],
    skipDuplicates: true,
  });
  return true;
}

/**
 * Invite device fix 2026-12-07 · Supabase Auth sign-up: the form's per-browser id hashed now (same HMAC as the legacy path),
 * so only the hash travels in the pending account's metadata until the e-mail is confirmed. Same limits as the form field.
 */
export const signupDeviceHash = (dev: unknown) => signalHash("device", typeof dev === "string" ? dev.trim().slice(0, 64) || null : null);

/** Forgets the invite cookie after a successful attribution (server actions and route handlers). */
export async function clearInviteCookie() {
  try {
    const { cookies } = await import("next/headers");
    (await cookies()).delete(REFERRAL_COOKIE);
  } catch {
    /* read-only context: the cookie simply expires */
  }
}

// ── What the inviter sees ─────────────────────────────────────────────────────────────────────────────────────────

export type InviteListRow = { id: string; createdAt: string } & InviteRowState;
export type InvitePageData = {
  mode: InvitesMode;
  code: string | null;
  rows: InviteListRow[];
  months: { earned: number; applied: number; kept: number };
  rewardedThisMonth: number;
  limit: number;
  /** The inviter pays now (the month goes onto the next renewal) or not (kept until they pay). */
  paying: boolean;
  /** Paying with a scheduled cancel (round 3, Pedro): the month moves the end of the subscription 1 month later. */
  cancelling: boolean;
};

/**
 * The page and the Progresso section: the code, each invite's state (no name or e-mail of the friend, only the sign-up day),
 * the months earned / applied / kept and this month's count. null when the switch is off.
 */
export async function invitePage(accountId: string, now = new Date(), settings?: AppSettings): Promise<InvitePageData | null> {
  const mode = await invitesModeNow(settings);
  if (mode === "off") return null;
  const [code, rows, acc] = await Promise.all([
    appDb().proReferralCode.findUnique({ where: { accountId }, select: { code: true } }),
    appDb().proReferral.findMany({
      where: { accountId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, inviteeId: true, status: true, reason: true, appliedAt: true, paidAt: true, months: true, days: true, createdAt: true, rewardedAt: true },
    }),
    appDb().academyLearner.findUnique({ where: { id: accountId }, select: { plan: true, stripeSubId: true } }),
  ]);
  const paying = !!acc?.stripeSubId && (acc.plan === "ACTIVE" || acc.plan === "CANCELED_UNTIL_END");
  // A friend who deleted their account before paying shows as "did not count: account deleted" (only the fact, nothing else).
  const pending = rows.filter((r) => r.status === "PENDING").map((r) => r.inviteeId);
  const gone = pending.length ? new Set((await appDb().academyLearner.findMany({ where: { id: { in: pending }, deletedAt: { not: null } }, select: { id: true } })).map((a) => a.id)) : new Set<string>();
  const month = monthStart(now);
  return {
    mode,
    code: mode === "live" ? (code?.code ?? null) : null,
    rows: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      ...(gone.has(r.inviteeId) ? ({ state: "not_counted", reason: "deleted" } as const) : inviteRowState(r)),
    })),
    months: monthsSummary(rows),
    // Only rows of this programme (`months` set) take a monthly slot; older 7-day rows don't (QA L3).
    rewardedThisMonth: rows.filter((r) => r.status === "REWARDED" && r.months != null && r.rewardedAt && r.rewardedAt >= month).length,
    limit: REFERRAL_MONTHLY_LIMIT,
    paying,
    cancelling: paying && acc?.plan === "CANCELED_UNTIL_END",
  };
}

// ── Transactions ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Runs in the Stripe webhook's transaction when there is one (one commit with the event), otherwise in its own. */
function inviteTx<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const current = usingAppPostgres() ? stripeTransaction() : undefined;
  if (current) return work(current as unknown as Prisma.TransactionClient);
  return appDb().$transaction((tx) => work(tx as unknown as Prisma.TransactionClient), { isolationLevel: "ReadCommitted", maxWait: 10_000, timeout: 30_000 });
}

const subEvent = (tx: Pick<Prisma.TransactionClient, "subEvent">, accountId: string, type: "INVITE_EARNED" | "INVITE_APPLIED" | "INVITE_VOIDED" | "INVITE_KEPT", meta: Record<string, unknown>, stripeRef?: string | null) =>
  tx.subEvent.create({ data: { accountId, type, stripeRef: stripeRef ?? null, meta: meta as Prisma.InputJsonValue } });

/**
 * Decides one paid invite inside a transaction with the inviter locked: same person → REJECTED; monthly limit → DEFERRED
 * (decided again by the daily job); otherwise REWARDED (1 month, kept until applied). Returns the outcome.
 */
async function decidePaid(tx: Prisma.TransactionClient, refId: string, at: Date): Promise<"rewarded" | "same_person" | "same_payment" | "monthly_limit" | "deleted" | null> {
  const row0 = await tx.proReferral.findUnique({ where: { id: refId }, select: { accountId: true } });
  if (!row0) return null;
  const inviter = await lockGrantAccount(tx, row0.accountId);
  const cur = await tx.proReferral.findUnique({ where: { id: refId } });
  if (!cur || !cur.paidAt || (cur.status !== "PENDING" && cur.status !== "DEFERRED")) return null;
  if (!inviter) return null;
  // The inviter deleted their account: the friend's payment no longer earns anything (QA L7).
  if (inviter.deletedAt) {
    await tx.proReferral.update({ where: { id: cur.id }, data: { status: "REJECTED", reason: "deleted" } });
    return "deleted";
  }
  const code = await tx.proReferralCode.findUnique({ where: { accountId: cur.accountId }, select: { signals: true } });
  // Only rows of this programme (`months` set) take a monthly slot (QA L3).
  const rewardedThisMonth = await tx.proReferral.count({ where: { accountId: cur.accountId, status: "REWARDED", months: { not: null }, rewardedAt: { gte: monthStart(at) } } });
  // The friend's normalised e-mail, from sign-up; rows from before round 3 read it now (if the account still exists).
  const friendMail = cur.emailHash ?? emailHash((await tx.academyLearner.findUnique({ where: { id: cur.inviteeId }, select: { email: true } }))?.email);
  if (friendMail && !cur.emailHash) await tx.proReferral.update({ where: { id: cur.id }, data: { emailHash: friendMail } });
  const d = paymentDecision({
    inviterSignals: readSignals(code?.signals), invitee: { ipHash: cur.ipHash, deviceHash: cur.deviceHash, emailHash: friendMail }, rewardedThisMonth,
    payment: { card: cur.cardHash, customer: cur.customerHash }, taken: await takenPayments(tx, cur.accountId, cur.id),
  });
  if (!d.ok) {
    await tx.proReferral.update({ where: { id: cur.id }, data: { status: d.reason === "monthly_limit" ? "DEFERRED" : "REJECTED", reason: d.reason } });
    return d.reason;
  }
  await tx.proReferral.update({ where: { id: cur.id }, data: { status: "REWARDED", reason: null, rewardedAt: at, months: INVITE_MONTHS, appliedAt: null } });
  await subEvent(tx, cur.accountId, "INVITE_EARNED", { referral: cur.id, months: INVITE_MONTHS }, cur.invoiceRef);
  return "rewarded";
}

/** Round 2 (Pedro 07/12): the payment behind a paid invoice, as HMAC hashes (card fingerprint, Stripe customer). Never card data. */
export type PaymentSignals = {
  card: string | null;
  customer: string | null;
  /** QA F1: the charge was already disputed or refunded when invoice.paid was handled (the dispute can arrive first). */
  reversed?: "disputed" | "refunded" | null;
};
/** QA F6: the Stripe reads here run inside the webhook transaction, so each is capped short; a timeout only drops the signal. */
const READ = { timeout: 4000 } as const;
type PaymentStripe = Pick<Stripe, "invoicePayments" | "paymentIntents" | "paymentMethods" | "charges">;
const refId = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

/**
 * Reads the card fingerprint of a paid invoice: the invoice's payments (from the payload when expanded, otherwise one
 * `invoicePayments.list` with the payment intent and its payment method expanded), then the payment method's card, or the
 * charge's card details for an out-of-band charge. A failure only loses the card signal (logged): billing never breaks on it.
 */
export async function invoicePaymentSignals(inv: Stripe.Invoice, stripe: PaymentStripe): Promise<PaymentSignals> {
  const customer = signalHash("customer", refId(inv.customer as string | { id: string } | null));
  let fingerprint: string | null = null;
  let reversed: PaymentSignals["reversed"] = null;
  const chargeState = (ch: Stripe.Charge | null | undefined) =>
    !ch ? null : ch.disputed ? ("disputed" as const) : (ch.amount_refunded ?? 0) > 0 || ch.refunded ? ("refunded" as const) : null;
  try {
    const embedded = (inv as unknown as { payments?: { data?: Stripe.InvoicePayment[] } }).payments?.data;
    const payments = embedded?.length ? embedded
      : inv.id ? (await stripe.invoicePayments.list({ invoice: inv.id, limit: 5, expand: ["data.payment.payment_intent.payment_method", "data.payment.payment_intent.latest_charge"] }, READ)).data : [];
    for (const p of payments) {
      if (p.status && p.status !== "paid") continue;
      const piRef = p.payment?.payment_intent;
      let charge: Stripe.Charge | null = null;
      if (piRef) {
        const pi = typeof piRef === "string" ? await stripe.paymentIntents.retrieve(piRef, { expand: ["payment_method", "latest_charge"] }, READ) : piRef;
        const pm = pi.payment_method;
        const method = typeof pm === "string" ? await stripe.paymentMethods.retrieve(pm, {}, READ) : pm;
        fingerprint = method?.card?.fingerprint ?? null;
        const lc = pi.latest_charge;
        charge = typeof lc === "string" ? await stripe.charges.retrieve(lc, {}, READ) : (lc ?? null);
      } else if (p.payment?.charge) {
        charge = typeof p.payment.charge === "string" ? await stripe.charges.retrieve(p.payment.charge, {}, READ) : p.payment.charge;
        fingerprint = charge.payment_method_details?.card?.fingerprint ?? null;
      }
      reversed = reversed ?? chargeState(charge);
      if (fingerprint) break;
    }
  } catch (e) {
    console.warn("[app] invite: payment signals not read", inv.id, e instanceof Error ? e.message : e);
  }
  return { card: signalHash("card", fingerprint), customer, reversed };
}

/** The hashed payments a friend's payment must not match: the inviter's own (customer + cards of their paid invoices) and
 *  those of the inviter's other friends who already paid (any outcome, deleted accounts included: covers delete-and-resign). */
async function takenPayments(tx: Prisma.TransactionClient, inviterId: string, exceptRef: string): Promise<{ cards: string[]; customers: string[]; emails: string[] }> {
  const cards = new Set<string>();
  const customers = new Set<string>();
  const emails = new Set<string>();
  const inviter = await tx.academyLearner.findUnique({ where: { id: inviterId }, select: { stripeCustomerId: true, email: true } });
  const own = signalHash("customer", inviter?.stripeCustomerId);
  if (own) customers.add(own);
  const ownMail = emailHash(inviter?.email);
  if (ownMail) emails.add(ownMail);
  const paid = await tx.subEvent.findMany({ where: { accountId: inviterId, type: "PAID" }, select: { meta: true }, orderBy: { at: "desc" }, take: 100 });
  for (const e of paid) {
    const m = e.meta as { card?: unknown; customer?: unknown } | null;
    if (typeof m?.card === "string") cards.add(m.card);
    if (typeof m?.customer === "string") customers.add(m.customer);
  }
  const friends = await tx.proReferral.findMany({ where: { accountId: inviterId, paidAt: { not: null }, NOT: { id: exceptRef } }, select: { cardHash: true, customerHash: true, emailHash: true } });
  for (const f of friends) {
    if (f.cardHash) cards.add(f.cardHash);
    if (f.customerHash) customers.add(f.customerHash);
    if (f.emailHash) emails.add(f.emailHash);
  }
  return { cards: [...cards], customers: [...customers], emails: [...emails] };
}

// ── Stripe webhook hooks ──────────────────────────────────────────────────────────────────────────────────────────

export type PaidInvoice = { id: string | null | undefined; amountPaid: number | null | undefined; paidAt: Date; payment?: PaymentSignals | null };

/**
 * `invoice.paid` for a SOJI Pro subscription (billing-sync.handleAppInvoice), after the PAID SubEvent was written:
 *  1. as an invited friend: the first invoice that really paid money (no earlier PAID SubEvent with an amount) decides
 *     the invite, in this transaction;
 *  2. after the commit: the months kept for this account (as an inviter) and for the friend's inviter go onto their
 *     subscriptions when those are paying.
 * Live only (switch and billing on); otherwise nothing happens.
 */
export async function inviteInvoicePaid(accountId: string, inv: PaidInvoice, stripe: ExtStripe | null, settings?: AppSettings): Promise<"rewarded" | "same_person" | "same_payment" | "monthly_limit" | "deleted" | "disputed" | "refunded" | "not_first" | null> {
  if (!(await invitesOn(settings))) return null;
  let out: "rewarded" | "same_person" | "same_payment" | "monthly_limit" | "deleted" | "disputed" | "refunded" | "not_first" | null = null;
  let inviterId: string | null = null;
  const ref = await appDb().proReferral.findUnique({ where: { inviteeId: accountId }, select: { id: true, accountId: true, status: true, paidAt: true } });
  if (ref && !ref.paidAt && (ref.status === "PENDING" || ref.status === "DEFERRED") && inv.id && qualifyingInvoice(inv)) {
    const earlier = await appDb().subEvent.count({ where: { accountId, type: "PAID", amountCents: { gt: 0 }, NOT: { stripeRef: inv.id } } });
    if (earlier > 0) out = "not_first";
    else {
      inviterId = ref.accountId;
      out = await inviteTx(async (tx) => {
        const marked = await tx.proReferral.updateMany({ where: { id: ref.id, paidAt: null, status: { in: ["PENDING", "DEFERRED"] } }, data: { paidAt: inv.paidAt, invoiceRef: inv.id!, cardHash: inv.payment?.card ?? null, customerHash: inv.payment?.customer ?? null } });
        if (!marked.count) return null;
        // QA F1: the charge was already disputed (or refunded) before this invoice.paid was handled, e.g. a dispute event
        // processed first: the month is never earned.
        const why = inv.payment?.reversed;
        if (why) {
          await tx.proReferral.update({ where: { id: ref.id }, data: { status: "REJECTED", reason: why, voidedAt: inv.paidAt } });
          await subEvent(tx, ref.accountId, "INVITE_VOIDED", { referral: ref.id, why, before: "reward" }, inv.id ?? null);
          return why;
        }
        return decidePaid(tx, ref.id, inv.paidAt);
      });
    }
  }
  if (stripe) {
    const targets = [accountId, ...(out === "rewarded" && inviterId ? [inviterId] : [])];
    for (const id of targets) await afterStripeCommit(() => applyInviteMonths(id, stripe));
  }
  return out;
}

/**
 * Puts the kept months of an inviter onto their subscription (extension ledger, kind INVITE, ref = invite id: idempotent),
 * only while the subscription is ACTIVE (past due, cancelled or none → kept). Runs outside the webhook transaction
 * (the ledger has its own, and calls Stripe). A failure leaves the month kept; the daily job and the next invoice retry.
 */
export async function applyInviteMonths(accountId: string, stripe: ExtStripe, now = new Date()): Promise<number> {
  const acc = await appDb().academyLearner.findUnique({ where: { id: accountId }, select: { plan: true, stripeSubId: true, deletedAt: true } });
  // Paying now, also with a scheduled cancel (round 3, Pedro: the month moves the end 1 month later; the ledger moves cancel_at).
  if (!acc || acc.deletedAt || !acc.stripeSubId || (acc.plan !== "ACTIVE" && acc.plan !== "CANCELED_UNTIL_END")) return 0;
  const rows = await appDb().proReferral.findMany({ where: { accountId, status: "REWARDED", months: { gt: 0 }, appliedAt: null, voidedAt: null }, orderBy: { rewardedAt: "asc" }, select: { id: true, months: true } });
  if (!rows.length) return 0;
  const { addExtension } = await import("@/lib/app/subscription-extensions");
  const { addMonth } = await import("@/lib/app/founder-bonus");
  let applied = 0;
  for (const r of rows) {
    try {
      const res = await addExtension(stripe, { id: acc.stripeSubId, accountId }, {
        kind: "INVITE", ref: r.id, seconds: (start) => { let t = start; for (let i = 0; i < (r.months ?? 1); i++) t = addMonth(t); return t - start; },
      }, now);
      if (res.state === "void") continue;
      const done = await appDb().proReferral.updateMany({ where: { id: r.id, status: "REWARDED", appliedAt: null }, data: { appliedAt: now, renewalTargetAt: new Date(res.target * 1000) } });
      if (done.count) {
        await subEvent(appDb() as unknown as Prisma.TransactionClient, accountId, "INVITE_APPLIED", { referral: r.id, months: r.months, renewal: new Date(res.target * 1000).toISOString() }, acc.stripeSubId);
        applied++;
      } else {
        // QA L4: the month went onto Stripe but a refund or dispute voided the row in the meantime → take it back off.
        const now2 = await appDb().proReferral.findUnique({ where: { id: r.id }, select: { voidedAt: true, status: true } });
        if (now2?.voidedAt || now2?.status === "REJECTED") {
          const { removeExtension } = await import("@/lib/app/subscription-extensions");
          await removeExtension(stripe, acc.stripeSubId, { kind: "INVITE", ref: r.id });
        }
      }
    } catch (e) {
      console.warn("[app] invite month not applied yet", r.id, e instanceof Error ? e.message : e);
      break;
    }
  }
  return applied;
}

/** Where a month already put on a renewal starts, from the ledger (paid end + the extensions recorded before it). */
function inviteSegmentStart(rows: ExtRow[], refId: string): number | null {
  const mine = rows.find((r) => r.kind === "INVITE" && r.ref === refId);
  if (!mine) return null;
  const p = mine.paidEnd.getTime();
  const before = rows
    .filter((r) => !r.removedAt && r.status !== "VOID" && r.paidEnd.getTime() === p)
    .sort((a, b) => a.appliedAt.getTime() - b.appliedAt.getTime() || a.id.localeCompare(b.id));
  let at = Math.floor(p / 1000);
  for (const r of before) {
    if (r.id === mine.id) return at;
    at += r.seconds;
  }
  return at;
}

/**
 * A refund (`charge.refunded`, partial or full: round 2) or a dispute (`charge.dispute.created`) of a SOJI Pro invoice. When it is an invited
 * friend's qualifying invoice and it happened within 14 days of that payment, the month stops counting unless it is
 * already running on the inviter's subscription. A month put on a renewal but not started is removed from the ledger after
 * the commit (and again by the daily job if that call fails). Runs whatever the switch (it only ever undoes a reward).
 * A dispute voids on `charge.dispute.created`; winning it later (`charge.dispute.closed`, won) does NOT give the month back
 * (Pedro, 07/12; QA M2). The rules copy says so.
 */
export async function inviteInvoiceReversed(invoiceId: string | null, why: "refunded" | "disputed", stripe: ExtStripe | null, at: Date): Promise<"none" | "late" | "used" | "void"> {
  if (!invoiceId) return "none";
  const row = await appDb().proReferral.findFirst({ where: { invoiceRef: invoiceId } });
  if (!row) return "none";
  const ledger = row.appliedAt ? await appDb().subscriptionExtension.findUnique({ where: { kind_ref: { kind: "INVITE", ref: row.id } } }) : null;
  let started = false;
  if (ledger && !ledger.removedAt && ledger.status !== "VOID") {
    const rows = (await appDb().subscriptionExtension.findMany({ where: { subscriptionId: ledger.subscriptionId } })) as ExtRow[];
    const start = inviteSegmentStart(rows, row.id);
    started = start == null || at.getTime() >= start * 1000;
  }
  const d = voidDecision({ status: row.status, invoiceRef: row.invoiceRef, refundedInvoice: invoiceId, paidAt: row.paidAt, at, applied: !!row.appliedAt, started });
  if (d === "none") return d;
  await inviteTx(async (tx) => {
    if (d === "void") {
      const changed = await tx.proReferral.updateMany({ where: { id: row.id, status: { in: ["REWARDED", "DEFERRED"] } }, data: { status: "REJECTED", reason: why, voidedAt: at } });
      if (changed.count && row.status === "REWARDED") await subEvent(tx, row.accountId, "INVITE_VOIDED", { referral: row.id, why, applied: !!row.appliedAt }, invoiceId);
    } else if (row.status === "REWARDED") {
      await subEvent(tx, row.accountId, "INVITE_KEPT", { referral: row.id, why, rule: d }, invoiceId);
    }
  });
  if (d === "void" && ledger && !ledger.removedAt && stripe) {
    const subId = ledger.subscriptionId;
    await afterStripeCommit(async () => {
      const { removeExtension } = await import("@/lib/app/subscription-extensions");
      await removeExtension(stripe, subId, { kind: "INVITE", ref: row.id });
    });
  }
  return d;
}

// ── Daily job ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Daily (cron app-game, live only): deferred invites decided again (a month with room), kept months applied for inviters
 * who now pay, and voided months still on a renewal removed (retry of a failed call). Bounded (500 rows per pass).
 */
export async function processInvites(now = new Date(), deps: { stripe?: ExtStripe | null; settings?: AppSettings } = {}) {
  const out: Record<string, number> = {};
  const bump = (k: string) => (out[k] = (out[k] ?? 0) + 1);
  const deferred = await appDb().proReferral.findMany({ where: { status: "DEFERRED", paidAt: { not: null } }, orderBy: { paidAt: "asc" }, take: 500, select: { id: true } });
  for (const r of deferred) bump((await inviteTx((tx) => decidePaid(tx, r.id, now)).catch(() => "error")) ?? "skipped");
  const stripe = deps.stripe ?? null;
  if (stripe) {
    const inviters = await appDb().proReferral.findMany({ where: { status: "REWARDED", months: { gt: 0 }, appliedAt: null, voidedAt: null }, distinct: ["accountId"], take: 500, select: { accountId: true } });
    for (const i of inviters) out.applied = (out.applied ?? 0) + (await applyInviteMonths(i.accountId, stripe, now).catch(() => 0));
    const voided = await appDb().proReferral.findMany({ where: { status: "REJECTED", reason: { in: ["refunded", "disputed"] }, appliedAt: { not: null } }, take: 500, select: { id: true } });
    if (voided.length) {
      const { removeExtension } = await import("@/lib/app/subscription-extensions");
      const ledger = await appDb().subscriptionExtension.findMany({ where: { kind: "INVITE", ref: { in: voided.map((v) => v.id) }, removedAt: null } });
      for (const l of ledger) {
        await removeExtension(stripe, l.subscriptionId, { kind: "INVITE", ref: l.ref }).then(() => bump("removed")).catch(() => bump("remove_error"));
      }
    }
  }
  return out;
}

