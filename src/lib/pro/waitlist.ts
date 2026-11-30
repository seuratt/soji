import { appDb, usingAppPostgres } from "@/lib/app/db";
import { hashToken, newSecret } from "@/lib/academy/crypto";
import { sendMailStrict } from "@/lib/mailer";
import { localizedUrl } from "@/lib/seo";
import { fill, proCopy } from "./copy";
import { openWave, placeFor, priceForWave, PRO_WAVES, tokenExpired } from "./waves";
import { bfOn, nextPosition, shownGiven } from "./black-friday";
import { prisma } from "@/lib/prisma";
import { seatTransaction } from "@/lib/app/seats";
import { founderWindowNotices, holdsSeat, keepsGroupPrice, windowState, type WindowAccount } from "./window";

/**
 * SOJI Pro founder waitlist (spec ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12 §3). Double opt-in: a seat is given only when the
 * person opens the e-mail link and presses "confirm" (a button, so link scanners do not take seats). Seats are numbered under a
 * MySQL named lock, and (wave, seat) is unique, so two confirmations can never get the same seat.
 */

type Db = Pick<ReturnType<typeof appDb>, "proWaitlist">;

/**
 * Seats handed out so far, as a running position (group 1 seat 12 = 12, group 2 seat 3 = 53). Uses the highest seat given,
 * not a count, so someone leaving the list never frees a number that would then be given twice.
 */
export async function seatsGiven(db: Db = appDb()): Promise<number> {
  const overflow = await db.proWaitlist.count({ where: { confirmedAt: { not: null }, wave: null } });
  if (overflow > 0) return PRO_WAVES.reduce((s, w) => s + w.size, 0);
  const last = await db.proWaitlist.findFirst({ where: { wave: { not: null } }, orderBy: [{ wave: "desc" }, { seat: "desc" }], select: { wave: true, seat: true } });
  if (!last?.wave || !last.seat) return 0;
  return PRO_WAVES.slice(0, last.wave - 1).reduce((s, w) => s + w.size, 0) + last.seat;
}

/**
 * The price group an e-mail pays (spec §3): a confirmed founder-list e-mail keeps its group's price; everyone else pays the
 * normal price. Pure lookup by e-mail; a forfeited seat (spec 2026-11-19 §5) no longer counts. Accounts use groupPriceFor().
 */
export async function priceForEmail(email: string) {
  const row = await appDb().proWaitlist.findUnique({ where: { email: email.trim().toLowerCase() }, select: { wave: true, confirmedAt: true, forfeitedAt: true, accountId: true } }).catch(() => null);
  const wave = row?.confirmedAt && !row.forfeitedAt && !row.accountId ? row.wave : null;
  return { wave, price: priceForWave(wave) };
}

/**
 * The founder-list row of an account: the one linked to it (another e-mail, §5.1 point 7) or else the one with its e-mail.
 * Only confirmed rows count.
 */
export async function founderRowFor(acc: { id: string; email: string }, db: Db = appDb()) {
  const rows = await db.proWaitlist
    .findMany({ where: { confirmedAt: { not: null }, OR: [{ accountId: acc.id }, { accountId: null, email: acc.email.trim().toLowerCase() }] }, select: { id: true, email: true, wave: true, seat: true, confirmedAt: true, forfeitedAt: true, accountId: true, convertedAt: true } });
  return rows.find((r) => r.accountId === acc.id) ?? rows.find((r) => !r.accountId) ?? null;
}

/**
 * What an account pays (spec 2026-11-19 §5.1): its group while it holds a seat and is not past the founder window; after a
 * forfeit, the price of the group open right now (DEC-10); no list row, the normal price (DEC-9).
 */
export async function groupPriceFor(acc: WindowAccount & { id: string; email: string }, now = new Date(), windowOn?: boolean, db: Db = appDb()) {
  const row = await founderRowFor(acc, db);
  // The window is only enforced while its e-mails are on (app_trial_emails_enabled): nobody loses a seat without being told.
  // A forfeit already recorded stays in force either way.
  const enforce = windowOn ?? (await import("@/lib/app/settings").then((m) => m.getAppSettings()).then((s) => s.trialEmailsEnabled).catch(() => false));
  const ruled = enforce ? acc : { ...acc, trialEndsAt: null };
  if (row && keepsGroupPrice(ruled, row, now)) return { wave: row.wave, reservationId: row.id, forfeited: false, price: priceForWave(row.wave) };
  const state = windowState(ruled, row, now).kind;
  const lost = !!row?.wave && (state === "forfeited" || state === "closing");
  if (lost) {
    const open = openWave(shownGiven(await seatsGiven(db), now));
    return { wave: open.wave, forfeited: true, closing: state === "closing", price: open.price };
  }
  return { wave: null, forfeited: false, price: priceForWave(null) };
}

/** The group open to new seats now: after the Black Friday deadline group 1 is closed to newcomers (black-friday.ts). */
export async function waitlistState(now = new Date()) {
  return openWave(shownGiven(await seatsGiven().catch(() => 0), now));
}

const eur = (cents: number, locale: string) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function mailHtml(paragraphs: string[], button?: { href: string; label: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px">${esc(p)}</p>`).join("");
  const btn = button
    ? `<p style="margin:22px 0"><a href="${esc(button.href)}" style="display:inline-block;background:#5457e5;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${esc(button.label)}</a></p><p style="margin:0 0 14px;font-size:13px;color:#555">${esc(button.href)}</p>`
    : "";
  return `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.6;color:#111;max-width:560px">${body}${btn}</div>`;
}

async function sendConfirm(row: { id: string; email: string; locale: string }, secret: string) {
  const m = proCopy(row.locale).mail;
  const link = localizedUrl(row.locale, `/pro/confirm/${secret}`);
  const paras = [m.hello, m.body, m.ignore];
  try {
    await sendMailStrict({ to: row.email, subject: m.subject, html: mailHtml(paras, { href: link, label: m.button }), text: `${paras.join("\n\n")}\n\n${link}` });
    await appDb().proWaitlist.update({ where: { id: row.id }, data: { mailedAt: new Date(), mailError: null } });
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("pro waitlist mail failed", msg);
    await appDb().proWaitlist.update({ where: { id: row.id }, data: { mailError: msg.slice(0, 300) } }).catch(() => {});
    return false;
  }
}

async function sendAlready(row: { id: string; email: string; locale: string; wave: number | null; seat: number | null }) {
  const m = proCopy(row.locale).mail;
  const price = priceForWave(row.wave);
  const line = row.wave && row.seat ? fill(m.alreadySeat, { seat: row.seat, total: 50, price: eur(price.month, row.locale) }) : m.alreadyList;
  const paras = [m.hello, line, m.alreadyNext];
  try {
    await sendMailStrict({ to: row.email, subject: m.alreadySubject, html: mailHtml(paras), text: paras.join("\n\n") });
  } catch (e) {
    console.error("pro waitlist mail failed", e instanceof Error ? e.message : e);
  }
}

/**
 * Sign-up. Always answers the same way to the caller (no account enumeration): a new or unconfirmed e-mail gets a fresh
 * confirmation link; an already confirmed one gets a reminder of its seat.
 */
export async function joinWaitlist(input: { email: string; locale: string; source: string | null; jobRef?: string | null; now?: Date }) {
  const now = input.now ?? new Date();
  const jobRef = input.jobRef ?? null;
  const existing = await appDb().proWaitlist.findUnique({ where: { email: input.email } });
  if (existing?.confirmedAt) {
    // The apply popup: keep the latest job the person wanted prepared, so the launch invite can start from it.
    if (jobRef) await appDb().proWaitlist.update({ where: { id: existing.id }, data: { jobRef } }).catch(() => {});
    await sendAlready(existing);
    return { mailed: true };
  }
  const secret = newSecret();
  const data = { tokenHash: hashToken(secret), tokenAt: now, consentAt: now, locale: input.locale, ...(jobRef ? { jobRef } : {}) };
  const row = existing
    ? await appDb().proWaitlist.update({ where: { id: existing.id }, data })
    : await appDb().proWaitlist.create({ data: { ...data, email: input.email, source: input.source } });
  return { mailed: await sendConfirm(row, secret) };
}

export type ConfirmView =
  | { state: "invalid" }
  | { state: "expired" }
  | { state: "pending"; email: string }
  | { state: "confirmed"; wave: number | null; seat: number | null };

const maskEmail = (e: string) => e.replace(/^(.).*(@.*)$/, "$1•••$2");

/** What the confirmation page shows for a link, without changing anything. */
export async function viewToken(secret: string, now = new Date()): Promise<ConfirmView> {
  if (!/^[a-f0-9]{64}$/.test(secret)) return { state: "invalid" };
  const row = await appDb().proWaitlist.findUnique({ where: { tokenHash: hashToken(secret) } }).catch(() => null);
  if (!row) return { state: "invalid" };
  if (row.confirmedAt) return { state: "confirmed", wave: row.wave, seat: row.seat };
  if (tokenExpired(row.tokenAt, now)) return { state: "expired" };
  return { state: "pending", email: maskEmail(row.email) };
}

/** Confirms the e-mail and gives the next seat (or a place on the normal-price list when every founder group is full). */
export async function confirmToken(secret: string, now = new Date()): Promise<ConfirmView> {
  const view = await viewToken(secret, now);
  if (view.state !== "pending") return view;
  const tokenHash = hashToken(secret);
  return appDb().$transaction(
    async (tx) => {
      const postgres = usingAppPostgres();
      if (postgres) {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('soji_pro_waitlist'))`;
      } else {
        const [lock] = await tx.$queryRaw<{ got: bigint | number | null }[]>`SELECT GET_LOCK('soji_pro_waitlist', 10) AS got`;
        if (!lock || Number(lock.got) !== 1) throw new Error("waitlist lock busy");
      }
      try {
        const row = await tx.proWaitlist.findUnique({ where: { tokenHash } });
        if (!row) return { state: "invalid" } as const;
        if (row.confirmedAt) return { state: "confirmed", wave: row.wave, seat: row.seat } as const;
        // Black Friday (2026-11-26): signed up before the deadline → group 1 while it has room, even when the e-mail is
        // confirmed after midnight; signed up after it → group 2 onwards (black-friday.ts).
        const given = await seatsGiven(tx);
        let place = placeFor(nextPosition(given, row.consentAt));
        if (bfOn(row.consentAt) && place?.wave !== 1) {
          const lastInGroup1 = (await tx.proWaitlist.findFirst({ where: { wave: 1 }, orderBy: { seat: "desc" }, select: { seat: true } }))?.seat ?? 0;
          if (lastInGroup1 < PRO_WAVES[0].size) place = { wave: 1, seat: lastInGroup1 + 1 };
        }
        await tx.proWaitlist.update({ where: { id: row.id }, data: { confirmedAt: now, wave: place?.wave ?? null, seat: place?.seat ?? null } });
        return { state: "confirmed", wave: place?.wave ?? null, seat: place?.seat ?? null } as const;
      } finally {
        if (!postgres) await tx.$queryRaw`SELECT RELEASE_LOCK('soji_pro_waitlist')`;
      }
    },
    { timeout: 15_000 },
  );
}

/**
 * "Remove me". An unconfirmed sign-up is deleted. A confirmed one has its e-mail erased but keeps the seat as taken, so a seat
 * number is never handed out twice and the public counter never goes down.
 */
export async function leaveWaitlist(secret: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) return false;
  const row = await appDb().proWaitlist.findUnique({ where: { tokenHash: hashToken(secret) } });
  if (!row) return false;
  if (!row.confirmedAt) {
    await appDb().proWaitlist.delete({ where: { id: row.id } });
    return true;
  }
  await appDb().proWaitlist.update({
    where: { id: row.id },
    data: { email: `${REMOVED_PREFIX}${row.id}`, tokenHash: hashToken(newSecret()), mailError: null },
  });
  return true;
}

/** E-mail placeholder of someone who left the list after confirming (the seat stays counted). */
export const REMOVED_PREFIX = "removed:";

/**
 * "I joined the list with another e-mail" (spec 2026-11-19 §5.1 point 7). Sends a link to that list e-mail; opening it links the
 * list row to the account. Same answer whether the e-mail is on the list or not (no enumeration).
 */
export async function startLink(acc: { id: string; email: string; locale: string }, rawEmail: string, now = new Date()): Promise<{ ok: boolean }> {
  const email = rawEmail.trim().toLowerCase();
  if (email === acc.email.trim().toLowerCase()) return { ok: true };
  const row = await appDb().proWaitlist.findUnique({ where: { email } });
  if (!row?.confirmedAt || (row.accountId && row.accountId !== acc.id)) return { ok: true };
  const secret = newSecret();
  const linked = await appDb().proWaitlist.updateMany({
    where: { id: row.id, accountId: row.accountId },
    data: { linkTokenHash: hashToken(secret), linkTokenAt: now, linkAccountId: acc.id },
  });
  if (!linked.count) return { ok: true };
  const { FOUNDER_COPY } = await import("@/lib/app/copy-founder");
  const { appLocale } = await import("@/lib/app/copy");
  const m = FOUNDER_COPY[appLocale(row.locale || acc.locale)].linkMail;
  const link = localizedUrl(row.locale || acc.locale, `/pro/link/${secret}`);
  const paras = [m.body.replace("{account}", maskEmail(acc.email)), m.ignore];
  // Same path as the other app e-mails: dev outbox locally, the site's mailboxes and their daily limit in production.
  const { sendTransactional } = await import("@/lib/mail/transactional");
  await sendTransactional({ to: row.email, subject: m.subject, html: mailHtml(paras, { href: link, label: m.button }), text: `${paras.join("\n\n")}\n\n${link}`, tag: "founder_link", locale: row.locale });
  return { ok: true };
}

export type LinkView = { state: "invalid" } | { state: "expired" } | { state: "pending"; account: string } | { state: "linked" };

/** What the link page shows, without changing anything. */
export async function viewLink(secret: string, now = new Date()): Promise<LinkView> {
  if (!/^[a-f0-9]{64}$/.test(secret)) return { state: "invalid" };
  const row = await appDb().proWaitlist.findUnique({ where: { linkTokenHash: hashToken(secret) } }).catch(() => null);
  if (!row?.linkAccountId || !row.linkTokenAt) return { state: "invalid" };
  if (tokenExpired(row.linkTokenAt, now)) return { state: "expired" };
  const acc = await appDb().academyLearner.findUnique({ where: { id: row.linkAccountId }, select: { email: true, deletedAt: true } });
  if (!acc || acc.deletedAt) return { state: "invalid" };
  return { state: "pending", account: maskEmail(acc.email) };
}

/** Links the list row to the account (a button press on the page, so link scanners do not do it). One list row per account. */
export async function confirmLink(secret: string, now = new Date()): Promise<LinkView> {
  if (!/^[a-f0-9]{64}$/.test(secret)) return { state: "invalid" };
  const tokenHash = hashToken(secret);
  return seatTransaction(async (tx) => {
    const row = await tx.proWaitlist.findUnique({ where: { linkTokenHash: tokenHash } });
    if (!row?.confirmedAt || !row.linkAccountId || !row.linkTokenAt || (row.accountId && row.accountId !== row.linkAccountId)) return { state: "invalid" };
    if (tokenExpired(row.linkTokenAt, now)) return { state: "expired" };
    const target = await tx.academyLearner.findUnique({ where: { id: row.linkAccountId } });
    if (!target || target.deletedAt || target.checkoutRef) return { state: "invalid" };

    const current = await founderRowFor(target, tx);
    if (current && current.id !== row.id && (current.accountId || holdsSeat(current))) return { state: "invalid" };

    // A checkout could still convert at the previously quoted price. Let it settle before moving the seat.
    const matching = await tx.academyLearner.findUnique({ where: { email: row.email } });
    if (matching && matching.id !== target.id && !matching.deletedAt && (matching.checkoutRef || matching.stripeSubId)) return { state: "invalid" };
    if (matching && matching.id !== target.id) {
      const pendingMail = await tx.trialNotice.findFirst({ where: { accountId: matching.id, kind: { in: founderWindowNotices }, claimedUntil: { gt: now } } });
      if (pendingMail) return { state: "invalid" };
    }

    const updated = await tx.proWaitlist.updateMany({
      where: { id: row.id, accountId: row.accountId, linkTokenHash: tokenHash, linkAccountId: target.id },
      data: { accountId: target.id, linkTokenHash: null, linkTokenAt: null, linkAccountId: null },
    });
    if (!updated.count) return { state: "invalid" };
    if (current?.id !== row.id && target.plan === "TRIAL") {
      await tx.academyLearner.update({ where: { id: target.id }, data: { founderWindowEndsAt: null } });
      await tx.trialNotice.deleteMany({ where: { accountId: target.id, kind: { in: founderWindowNotices } } });
    }
    return { state: "linked" };
  });
}

/** Restore the original seat and clear the previous notice cycle together with the audit entry. */
export async function restoreFounderReservation(
  id: string,
  adminEmail: string,
  reason: string,
  writeAudit?: (tx: import("@prisma/client").Prisma.TransactionClient, accountId: string) => Promise<void>,
) {
  if (!reason.trim()) return "reason_required" as const;
  return seatTransaction(async (tx, now) => {
    const row = await tx.proWaitlist.findUnique({ where: { id } });
    if (!row?.confirmedAt || !row.wave || !row.forfeitedAt) return "not_released" as const;
    const learner = await tx.academyLearner.findUnique({ where: row.accountId ? { id: row.accountId } : { email: row.email } });
    if (!learner || learner.deletedAt || (await founderRowFor(learner, tx))?.id !== row.id) return "no_account" as const;

    const sending = await tx.trialNotice.findFirst({
      where: { accountId: learner.id, kind: { in: founderWindowNotices }, claimedUntil: { gt: now } },
      select: { id: true },
    });
    if (learner.checkoutRef || sending) return "processing" as const;

    await tx.proWaitlist.update({ where: { id }, data: { forfeitedAt: null } });
    await tx.academyLearner.update({ where: { id: learner.id }, data: { founderWindowEndsAt: null } });
    await tx.trialNotice.deleteMany({ where: { accountId: learner.id, kind: { in: founderWindowNotices } } });
    if (writeAudit) await writeAudit(tx, learner.id);
    else await (usingAppPostgres() ? prisma.adminAccessLog : tx.adminAccessLog).create({
      data: { adminEmail: adminEmail.slice(0, 191), accountId: learner.id, action: "EDIT", field: `Founder restored: ${reason.trim()}`.slice(0, 80) },
    });
    return "restored" as const;
  });
}
