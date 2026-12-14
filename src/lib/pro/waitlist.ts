import { appDb, usingAppPostgres } from "@/lib/app/db";
import { FINE, appleShell, body, esc, footer, p, pill } from "@/lib/mail/apple-layout";
import { hashToken, newSecret } from "@/lib/academy/crypto";
import { sendMailStrict } from "@/lib/mailer";
import { localizedUrl } from "@/lib/seo";
import { fill, proCopy } from "./copy";
import { openWave, placeFor, priceForWave, PRO_WAVES, tokenExpired } from "./waves";
import { honoursGroup1, nextPosition, shownGiven } from "./black-friday";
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
 * APP-555 (D1): group 1 may hold more than 50 seats (every sign-up saved until 30/11 is honoured); those extra seats never push
 * the running position into group 2, so the first group-2 seat is still 51.
 */
export async function seatsGiven(db: Db = appDb()): Promise<number> {
  const overflow = await db.proWaitlist.count({ where: { confirmedAt: { not: null }, wave: null } });
  if (overflow > 0) return PRO_WAVES.reduce((s, w) => s + w.size, 0);
  const last = await db.proWaitlist.findFirst({ where: { wave: { not: null } }, orderBy: [{ wave: "desc" }, { seat: "desc" }], select: { wave: true, seat: true } });
  if (!last?.wave || !last.seat) return 0;
  return PRO_WAVES.slice(0, last.wave - 1).reduce((s, w) => s + w.size, 0) + Math.min(last.seat, PRO_WAVES[last.wave - 1]?.size ?? last.seat);
}

type LockTx = Pick<import("@prisma/client").Prisma.TransactionClient, "$queryRaw" | "$executeRaw">;

/**
 * Runs `fn` inside the founder-list lock that every seat numbering takes (e-mail confirmation and the admin merge), so two seats
 * are never numbered at once. Run it in a READ COMMITTED transaction (WAITLIST_TX) so the reads after the lock see every seat
 * committed before it.
 * PostgreSQL: transaction advisory lock. MySQL: an exclusive lock on the `pro_waitlist_lock` settings row.
 * Both are held until commit or rollback. (APP-555: the MySQL path used GET_LOCK and released it before the commit, so a second
 * confirmation could read the seats before the first one was committed and hit the unique (wave, seat); the race test in
 * founders-launch.integration.test.ts showed it.)
 */
export async function withWaitlistLock<T>(tx: LockTx, fn: () => Promise<T>): Promise<T> {
  if (usingAppPostgres()) {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext('soji_pro_waitlist'))`;
  } else {
    await tx.$executeRaw`INSERT INTO AppSetting (\`key\`, value, updatedAt) VALUES ('pro_waitlist_lock', '', NOW(3)) ON DUPLICATE KEY UPDATE updatedAt = updatedAt`;
  }
  return fn();
}

/** Transaction options for seat numbering (see withWaitlistLock). */
export const WAITLIST_TX = { timeout: 15_000, isolationLevel: "ReadCommitted" as const };

/**
 * The seat a newly confirmed row takes (call it under withWaitlistLock).
 * APP-555 (D1): signed up until 30/11 (consentAt before BF_END) → always group 1, the next group-1 seat, even past 50.
 * Signed up later (D3) → the next seat from group 2 on, or the launch list (null) once every founder group is full.
 */
export async function placeNext(db: Db, consentAt: Date): Promise<{ wave: number; seat: number } | null> {
  if (honoursGroup1(consentAt)) {
    const last = (await db.proWaitlist.findFirst({ where: { wave: 1 }, orderBy: { seat: "desc" }, select: { seat: true } }))?.seat ?? 0;
    return { wave: 1, seat: last + 1 };
  }
  return placeFor(nextPosition(await seatsGiven(db), consentAt));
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
    .findMany({ where: { confirmedAt: { not: null }, OR: [{ accountId: acc.id }, { accountId: null, email: acc.email.trim().toLowerCase() }] }, select: { id: true, email: true, wave: true, seat: true, confirmedAt: true, forfeitedAt: true, accountId: true, convertedAt: true, consentAt: true, confirmedBy: true, bonusAppliedAt: true, bonusRemovedAt: true, bonusPaidUntil: true } });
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
  return openWave(shownGiven(await shownSeatsGiven(), now));
}

/**
 * `seatsGiven` for display only (the Pro block on site pages, the /pro page), kept 5 minutes in memory. It ran on every page
 * render: 2.7 million small Supabase queries since 2026-11-19. Seat numbering never uses it (it reads inside the lock).
 */
let seatsCache: { at: number; value: number } | null = null;
const SEATS_TTL_MS = 5 * 60_000;
async function shownSeatsGiven(): Promise<number> {
  if (seatsCache && Date.now() - seatsCache.at < SEATS_TTL_MS) return seatsCache.value;
  const value = await seatsGiven().catch(() => null);
  if (value === null) return seatsCache?.value ?? 0;
  seatsCache = { at: Date.now(), value };
  return value;
}

const eur = (cents: number, locale: string) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

/** Apple layout (Pedro 2026-12-08). The raw link stays visible under the button for clients that block buttons. */
function mailHtml(paragraphs: string[], button?: { href: string; label: string }, lang = "en") {
  const text = paragraphs.map((x, i) => p(esc(x), { mb: i === paragraphs.length - 1 ? 0 : 18 })).join("");
  const rows = [body(text, "32px 40px 8px")];
  if (button) {
    rows.push(`<tr><td style="padding:28px 40px 8px">${pill(button.href, `${esc(button.label)} &rsaquo;`, { big: true })}</td></tr>`);
    rows.push(footer([`<a href="${esc(button.href)}" style="color:${FINE}">${esc(button.href)}</a>`]));
  }
  return appleShell({ lang, preheader: paragraphs[1] ?? paragraphs[0] ?? "", rows });
}

async function sendConfirm(row: { id: string; email: string; locale: string }, secret: string) {
  const m = proCopy(row.locale).mail;
  const link = localizedUrl(row.locale, `/pro/confirm/${secret}`);
  const paras = [m.hello, m.body, m.ignore];
  try {
    await sendMailStrict({ to: row.email, subject: m.subject, html: mailHtml(paras, { href: link, label: m.button }, row.locale), text: `${paras.join("\n\n")}\n\n${link}` });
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
  const total = PRO_WAVES[(row.wave ?? 1) - 1]?.size ?? PRO_WAVES[0].size;
  // D1: group 1 can pass 50 and is closed, so a group-1 seat never reads "of 50" ("Seat 12 · Group 1").
  const line = row.wave && row.seat
    ? fill(row.wave === 1 ? m.alreadySeatHonoured : m.alreadySeat, { seat: row.seat, total, price: eur(price.month, row.locale) })
    : m.alreadyList;
  const paras = [m.hello, line, m.alreadyNext];
  try {
    await sendMailStrict({ to: row.email, subject: m.alreadySubject, html: mailHtml(paras, undefined, row.locale), text: paras.join("\n\n") });
  } catch (e) {
    console.error("pro waitlist mail failed", e instanceof Error ? e.message : e);
  }
}

/**
 * Sign-up. Always answers the same way to the caller (no account enumeration): a new or unconfirmed e-mail gets a fresh
 * confirmation link; an already confirmed one gets a reminder of its seat.
 */
export async function joinWaitlist(input: { email: string; locale: string; source: string | null; jobRef?: string | null; now?: Date; existingOnly?: boolean }) {
  const now = input.now ?? new Date();
  const jobRef = input.jobRef ?? null;
  const existing = await appDb().proWaitlist.findUnique({ where: { email: input.email } });
  if (existing?.confirmedAt) {
    // The apply popup: keep the latest job the person wanted prepared, so the launch invite can start from it.
    if (jobRef) await appDb().proWaitlist.update({ where: { id: existing.id }, data: { jobRef } }).catch(() => {});
    await sendAlready(existing);
    return { mailed: true, found: true };
  }
  // Public launch (QA 2026-12-07): no new rows; someone already on the list still gets a fresh confirmation link.
  if (!existing && input.existingOnly) return { mailed: false, found: false };
  const secret = newSecret();
  const data = { tokenHash: hashToken(secret), tokenAt: now, locale: input.locale, ...(jobRef ? { jobRef } : {}) };
  // APP-555 F1: signing up again only refreshes the link. The first consent date stays, so someone who saved a seat before the
  // Black Friday deadline keeps group 1 and the free month when they finally confirm.
  const row = existing
    ? await appDb().proWaitlist.update({ where: { id: existing.id }, data })
    : await appDb().proWaitlist.create({ data: { ...data, consentAt: now, email: input.email, source: input.source } });
  return { mailed: await sendConfirm(row, secret), found: Boolean(existing) };
}

/**
 * "Send me a new link" on an expired confirmation page (public launch, QA 2026-12-07): the old link identifies the unconfirmed row,
 * which gets a fresh 72 h link to the same e-mail. The consent date is untouched, so the group the person signed up for stays theirs
 * (Pedro 2026-12-07: confirming after the launch keeps the group 2 seat).
 */
export async function resendConfirmation(secret: string, now = new Date()): Promise<"sent" | "mail" | "confirmed" | "valid" | "invalid"> {
  if (!/^[a-f0-9]{64}$/.test(secret)) return "invalid";
  const oldHash = hashToken(secret);
  const row = await appDb().proWaitlist.findUnique({ where: { tokenHash: oldHash } });
  if (!row) return "invalid";
  if (row.confirmedAt) return "confirmed";
  // Only an expired link renews (QA 2026-12-07): a valid one is confirmed with the button already on the page.
  if (!tokenExpired(row.tokenAt, now)) return "valid";
  const fresh = newSecret();
  // Conditional swap: of several parallel clicks with the same old link, only the one that replaces it sends an e-mail.
  const { count } = await appDb().proWaitlist.updateMany({ where: { id: row.id, tokenHash: oldHash, confirmedAt: null }, data: { tokenHash: hashToken(fresh), tokenAt: now } });
  if (count !== 1) return "invalid";
  return (await sendConfirm(row, fresh)) ? "sent" : "mail";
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
    (tx) =>
      withWaitlistLock(tx, async () => {
        const row = await tx.proWaitlist.findUnique({ where: { tokenHash } });
        if (!row) return { state: "invalid" } as const;
        if (row.confirmedAt) return { state: "confirmed", wave: row.wave, seat: row.seat } as const;
        // Black Friday (2026-11-26) + D1 (APP-555): signed up before the deadline → group 1, even past 50 and even when the
        // e-mail is confirmed after midnight; signed up after it → group 2 onwards (black-friday.ts).
        const place = await placeNext(tx, row.consentAt);
        await tx.proWaitlist.update({ where: { id: row.id }, data: { confirmedAt: now, wave: place?.wave ?? null, seat: place?.seat ?? null } });
        return { state: "confirmed", wave: place?.wave ?? null, seat: place?.seat ?? null } as const;
      }),
    WAITLIST_TX,
  );
}

/**
 * "Remove me". An unconfirmed sign-up is deleted. A confirmed one has its e-mail erased but keeps the seat as taken, so a seat
 * number is never handed out twice and the public counter never goes down ("removed"). Someone who pays keeps seat and e-mail and
 * only stops list e-mails ("kept", APP-555).
 */
export async function leaveWaitlist(secret: string): Promise<false | "removed" | "kept"> {
  if (!/^[a-f0-9]{64}$/.test(secret)) return false;
  const row = await appDb().proWaitlist.findUnique({ where: { tokenHash: hashToken(secret) } });
  if (!row) return false;
  if (!row.confirmedAt) {
    await appDb().proWaitlist.delete({ where: { id: row.id } });
    return "removed";
  }
  // APP-555 fix round 1 (M3): someone who pays is an active founder. "Leave" keeps the seat and the e-mail (the price follows the
  // row) and only stops list e-mails.
  if (row.convertedAt && !row.forfeitedAt) {
    await appDb().proWaitlist.update({ where: { id: row.id }, data: { listOptOutAt: row.listOptOutAt ?? new Date() } });
    return "kept";
  }
  await appDb().proWaitlist.update({
    where: { id: row.id },
    // APP-555 (D2): a seat added by the admin merge that the person disowns ("não fui eu") is also released; its number stays taken.
    data: { email: `${REMOVED_PREFIX}${row.id}`, tokenHash: hashToken(newSecret()), mailError: null, ...(row.confirmedBy === "admin-bf" && !row.forfeitedAt ? { forfeitedAt: new Date() } : {}) },
  });
  return "removed";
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
  await sendTransactional({ to: row.email, subject: m.subject, html: mailHtml(paras, { href: link, label: m.button }, row.locale), text: `${paras.join("\n\n")}\n\n${link}`, tag: "founder_link", locale: row.locale });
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
