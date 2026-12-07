/**
 * SOJI App invites (spec ESPECIFICACAO_CONVITES_2026-12-07, Pedro's poll 07/12). Pure rules, no database:
 * - the inviter earns 1 free month when the invited friend's first invoice is paid (`invoice.paid`, amount > 0);
 * - the friend gets nothing extra (no copy may promise anything to them);
 * - at most 3 rewarded invites per calendar month (UTC) for one inviter; the same IP or device (hashes only) never counts;
 * - a refund or a dispute of that first invoice within 14 days voids the month if it has not been used yet.
 * Built on the APP-554 phase-2 backend (code, `soji_ref` cookie, ProReferralCode / ProReferral), which gave 7 Pro days
 * on a complete profile; that path is gone.
 */

export const INVITE_MONTHS = 1;
export const REFERRAL_MONTHLY_LIMIT = 3;
/** A refund or dispute of the friend's first paid invoice up to this many days after it was paid voids an unused month. */
export const INVITE_VOID_DAYS = 14;
const DAY_MS = 86_400_000;

/** PENDING (signed up, not paid) | DEFERRED (paid, over the monthly limit: decided again next month) | REWARDED | REJECTED. */
export type ReferralStatus = "PENDING" | "DEFERRED" | "REWARDED" | "REJECTED";
export type RejectReason = "same_person" | "same_payment" | "refunded" | "disputed" | "deleted";

export const isReferralCode = (v: unknown): v is string => typeof v === "string" && /^[A-Z2-9]{8}$/.test(v);

/** First day (UTC) of the calendar month of `now`: the monthly limit counts rewards from here. */
export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/**
 * One e-mail per mailbox, for comparing accounts (QA M1, round 3): lowercase, without a "+tag", and for Gmail without the dots
 * (googlemail.com counts as gmail.com). "Ana.Silva+soji@GMail.com" and "anasilva@googlemail.com" are the same person.
 */
export function normalizeEmail(email: string | null | undefined): string | null {
  const e = (email ?? "").trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1 || at === e.length - 1) return null;
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  const plus = local.indexOf("+");
  if (plus >= 0) local = local.slice(0, plus);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domain}` : null;
}

/**
 * Whether a friend's first payment earns the inviter a month:
 * - never the same person (checked first, so a same-person row never waits for a free slot):
 *   · the friend signed up from the same network AND the same device as the inviter (round 3, Pedro: the same IP alone is
 *     not enough, colleagues and family count), or
 *   · the friend's e-mail is the inviter's, or another paying friend's, once normalised (`normalizeEmail`, hashed);
 * - never the same payment: the card fingerprint or Stripe customer of the inviter or of another paying friend (round 2);
 * - at most 3 rewarded invites per calendar month; over it → wait (DEFERRED) and count in a month with room.
 * The caller checks the switch (`app_invites` and billing on).
 */
export function paymentDecision(input: {
  inviterSignals: { ip: string[]; device: string[] };
  invitee: { ipHash: string | null; deviceHash: string | null; emailHash?: string | null };
  rewardedThisMonth: number;
  /** Round 2 (Pedro 07/12): the friend's payment (hashed card fingerprint and Stripe customer). */
  payment?: { card: string | null; customer: string | null };
  /** What the friend must not match: the inviter's own and those of the inviter's other friends who already paid. */
  taken?: { cards: string[]; customers: string[]; emails?: string[] };
}): { ok: true } | { ok: false; reason: "same_person" | "same_payment" | "monthly_limit" } {
  const { ip, device } = input.inviterSignals;
  const taken = input.taken ?? { cards: [], customers: [] };
  const sameSpot = !!input.invitee.ipHash && ip.includes(input.invitee.ipHash) && !!input.invitee.deviceHash && device.includes(input.invitee.deviceHash);
  const sameMail = !!input.invitee.emailHash && (taken.emails ?? []).includes(input.invitee.emailHash);
  if (sameSpot || sameMail) return { ok: false, reason: "same_person" };
  const pay = input.payment;
  if (pay && ((pay.card && taken.cards.includes(pay.card)) || (pay.customer && taken.customers.includes(pay.customer)))) return { ok: false, reason: "same_payment" };
  if (input.rewardedThisMonth >= REFERRAL_MONTHLY_LIMIT) return { ok: false, reason: "monthly_limit" };
  return { ok: true };
}

/** A paid invoice that qualifies a friend: really paid money (a 0 € invoice is not "paying"). */
export const qualifyingInvoice = (inv: { amountPaid: number | null | undefined }) => (inv.amountPaid ?? 0) > 0;

/**
 * What a refund or dispute of a payment does to an invite (spec §1):
 * - "none": not the friend's qualifying invoice, or the row is no longer counting (already rejected);
 * - "late": more than 14 days after the qualifying payment → the month stays;
 * - "used": the month is already running or over on the inviter's subscription → it stays (it cannot be taken back);
 * - "void": the row stops counting; when the month was already put on the inviter's renewal (`appliedUnstarted`) the
 *   ledger entry is removed too.
 */
export function voidDecision(i: {
  status: string;
  invoiceRef: string | null;
  refundedInvoice: string | null;
  paidAt: Date | null;
  at: Date;
  applied: boolean;
  /** Only when applied: the month's segment on the inviter's subscription has started (or the period it follows has ended). */
  started: boolean;
}): "none" | "late" | "used" | "void" {
  if (!i.invoiceRef || !i.refundedInvoice || i.invoiceRef !== i.refundedInvoice) return "none";
  if (i.status !== "REWARDED" && i.status !== "DEFERRED") return "none";
  if (!i.paidAt || i.at.getTime() - i.paidAt.getTime() > INVITE_VOID_DAYS * DAY_MS) return "late";
  if (i.status === "REWARDED" && i.applied && i.started) return "used";
  return "void";
}

/** What the inviter sees per invite (no name, no e-mail: only the state, the sign-up day and why it did not count). */
export type InviteRowState =
  | { state: "signed_up" }
  | { state: "paid"; waiting: "monthly_limit" }
  | { state: "rewarded"; applied: boolean; days: number | null }
  | { state: "not_counted"; reason: RejectReason | "inactive" | "other" };

export function inviteRowState(r: { status: string; reason: string | null; appliedAt: Date | null; paidAt: Date | null; months: number | null; days: number | null }): InviteRowState {
  if (r.status === "REWARDED") return { state: "rewarded", applied: !!r.appliedAt || (r.months == null && r.days != null), days: r.months == null ? r.days : null };
  if (r.status === "REJECTED") {
    const reason = r.reason === "same_person" || r.reason === "same_payment" || r.reason === "refunded" || r.reason === "disputed" || r.reason === "deleted" || r.reason === "inactive" ? r.reason : "other";
    return { state: "not_counted", reason };
  }
  // A DEFERRED row only means "paid, waiting for a month with room" when the payment is recorded (older rows: still waiting to pay).
  if (r.status === "DEFERRED" && r.paidAt) return { state: "paid", waiting: "monthly_limit" };
  return { state: "signed_up" };
}

/** Months earned by an inviter: rewarded rows of the new rule (1 month each); old 7-day rows are not months. */
export function monthsSummary(rows: { status: string; months: number | null; appliedAt: Date | null }[]) {
  const won = rows.filter((r) => r.status === "REWARDED" && r.months);
  const earned = won.reduce((n, r) => n + (r.months ?? 0), 0);
  const applied = won.filter((r) => r.appliedAt).reduce((n, r) => n + (r.months ?? 0), 0);
  return { earned, applied, kept: earned - applied };
}

export function readSignals(v: unknown): { ip: string[]; device: string[] } {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string" && /^[a-f0-9]{64}$/.test(s)).slice(-10) : []);
  return { ip: list(o.ip), device: list(o.device) };
}
export function withSignal(sig: { ip: string[]; device: string[] }, ip: string | null, device: string | null) {
  const add = (l: string[], v: string | null) => (v && !l.includes(v) ? [...l, v].slice(-10) : l);
  return { ip: add(sig.ip, ip), device: add(sig.device, device) };
}

/** The invite link (`/app/register?ref=CODE`; English has no locale prefix). */
export const inviteUrl = (origin: string, locale: string, code: string) => `${origin}/${locale === "en" ? "" : `${locale}/`}app/register?ref=${code}`;

/** Share links (only links: SOJI sends nothing). The text never promises anything to the friend. */
export function shareLinks(url: string, text: string, subject: string) {
  const e = encodeURIComponent;
  return {
    whatsapp: `https://wa.me/?text=${e(`${text} ${url}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`,
    email: `mailto:?subject=${e(subject)}&body=${e(`${text}\n\n${url}`)}`,
  };
}
