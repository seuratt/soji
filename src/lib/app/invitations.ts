import { Prisma } from "@prisma/client";
import { z } from "zod";
import { hashPassword, hashToken, newSecret, passwordProblem } from "@/lib/academy/crypto";
import { afterAuditedWrite, recordAppAdminAudit } from "@/lib/admin/app-audit";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { absoluteUrl } from "@/lib/site";
import { academyOnlyAccount } from "./account-scope";
import { appLocale, appPath } from "./copy";
import { invitationCopy } from "./copy-invitations";
import { appDb, usingAppPostgres } from "./db";
import { invitationState, INVITATION_VALID_MS } from "./invitation-status";
import { appAdmissionsGate, isAppAdmissionsOpen } from "./settings";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabasePasswordProblem } from "./supabase-auth";
import { grantConflict, lockGrantAccount, seatAvailable, writeGrant, GRANT_DAYS } from "./pro-grant";

const recipientInput = z.object({
  email: z.string().trim().toLowerCase().max(190).pipe(z.email()),
  name: z.string().trim().max(120),
  locale: z.enum(["pt", "en", "es"]),
});
/** APP-136 · optional PRO offered with the invitation: mandatory reason, optional ticket reference. */
const offerInput = z.object({
  reason: z.string().trim().min(3).max(200),
  ticket: z.string().trim().max(191).optional().transform((v) => v || null),
});
const validToken = /^[a-f0-9]{64}$/;
const keyInput = z.string().regex(/^[a-zA-Z0-9_-]{1,191}$/);
const revisionInput = z.number().int().positive().max(2_147_483_646);

/**
 * Who owns an address, on either backend. hasCredential: MySQL passwordHash; PostgreSQL a linked Supabase Auth user
 * or a migrated scrypt hash still waiting for its first Supabase login (LegacyCredential, cutover option B).
 */
type Identity = { id: string; email: string; name: string; deletedAt: Date | null; emailVerifiedAt: Date | null; hasCredential: boolean };
type RawIdentity = Omit<Identity, "hasCredential"> & { hasCredential: boolean | number | bigint };
const normal = (row: RawIdentity | undefined): Identity | null => row ? { ...row, hasCredential: !!Number(row.hasCredential) } : null;
type Access = Awaited<ReturnType<typeof requireAppAdmin>>;
type InviteAction = "INVITE_ISSUED" | "INVITE_RESENT" | "INVITE_SENT" | "INVITE_FAILED" | "INVITE_UNKNOWN" | "INVITE_OFFER_WITHDRAWN";

function auditDelivery(tx: Prisma.TransactionClient, access: Access, id: string, reason: InviteAction, outcome?: "FAILED" | "UNKNOWN") {
  return recordAppAdminAudit(tx, access, { targetId: id, targetType: "APP_INVITE", action: "INVITE", reason, outcome });
}

function allowedIdentity(account: Identity | null, email: string, accountId: string | null) {
  if (accountId && account?.id !== accountId) return false;
  return !account || (!account.deletedAt && account.email.trim().toLowerCase() === email);
}

async function lockedRecipient(tx: Prisma.TransactionClient, email: string) {
  const [row] = usingAppPostgres()
    ? await tx.$queryRaw<RawIdentity[]>`
        SELECT a.id, a.email::text AS email, a.name, a."deletedAt", a."emailVerifiedAt",
          (a."authUserId" IS NOT NULL OR EXISTS (SELECT 1 FROM "LegacyCredential" c WHERE c."accountId" = a.id)) AS "hasCredential"
        FROM "AcademyLearner" a WHERE a.email = ${email}::citext FOR UPDATE OF a
      `
    : await tx.$queryRaw<RawIdentity[]>`
        SELECT id, email, name, deletedAt, emailVerifiedAt, passwordHash IS NOT NULL AS hasCredential
        FROM AcademyLearner WHERE email = ${email} FOR UPDATE
      `;
  return normal(row);
}

async function readRecipient(email: string) {
  return appDb().$transaction((tx) => lockedRecipient(tx as unknown as Prisma.TransactionClient, email));
}

async function identityKind(tx: Pick<Prisma.TransactionClient, "academyLearner">, account: Identity | null) {
  if (!account) return "NEW" as const;
  const academyOnly = await tx.academyLearner.findFirst({
    where: { id: account.id, ...academyOnlyAccount, appInvitations: { none: { acceptedAt: { not: null } } } },
    select: { id: true },
  });
  return academyOnly ? "ACADEMY" as const : "APP" as const;
}

async function deliverInvitation(invite: { id: string; email: string; locale: string; revision: number }, token: string, access: Access) {
  const locale = appLocale(invite.locale);
  const c = invitationCopy[locale];
  // Keep the token out of URL paths and query strings. The browser submits it in an explicit POST.
  const href = absoluteUrl(`${appPath(locale, "/invite")}#${token}`);
  const mail = renderAppEmail({ locale, invitation: true, heading: c.title, body: c.body, button: { label: c.open, href } });
  const sent = await sendTransactional({ ...mail, to: invite.email, subject: c.subject, tag: "invite_account", locale, metadataOnly: true });
  const delivery = sent.ok ? "SENT" : sent.uncertain ? "UNKNOWN" : "FAILED";
  await appDb().$transaction(async tx => {
    const updated = await tx.appInvitation.updateMany({
      where: { id: invite.id, revision: invite.revision },
      data: { delivery, ...(delivery === "FAILED" ? { tokenHash: null } : {}) },
    });
    if (updated.count) await auditDelivery(tx, access, invite.id, `INVITE_${delivery}`, delivery === "SENT" ? undefined : delivery);
  });
  await afterAuditedWrite();
}

async function retryInvitationTransaction<T>(
  apply: (tx: Prisma.TransactionClient) => Promise<T>,
  isolationLevel: "RepeatableRead" | "ReadCommitted" = "RepeatableRead",
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      // ReadCommitted when a seat is counted: reads after the admission lock must see every committed seat.
      return await appDb().$transaction(apply, { isolationLevel });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P2002", "P2034"].includes(error.code) || attempt >= 2) throw error;
    }
  }
}

export async function issueAppInvitation(raw: unknown, rawOffer?: unknown) {
  const access = await requireAppAdmin("accounts:manage");
  const parsed = recipientInput.safeParse(raw);
  const offer = rawOffer === undefined ? null : offerInput.safeParse(rawOffer);
  if (!parsed.success || (offer && !offer.success)) return { status: "invalid" } as const;
  const { email, name, locale } = parsed.data;
  const token = newSecret();
  const result = await retryInvitationTransaction(async tx => {
    if (!(await appAdmissionsGate(tx))) return { status: "paused" } as const;
    const now = new Date();
    // Admission lock before the account lock, the same order as the account file grant.
    const free = offer ? await seatAvailable(tx, now, null) : true;
    const existing = await tx.appInvitation.findUnique({ where: { email }, select: { id: true, email: true } });
    if (existing) return existing.email === email ? { status: "duplicate", id: existing.id } as const : { status: "unavailable" } as const;

    const account = await lockedRecipient(tx, email);
    if (!allowedIdentity(account, email, null)) return { status: "unavailable" } as const;
    if (offer && account) {
      // Ownership is checked again at acceptance; here only what already rules the offer out (APP-122 §5).
      if (grantConflict(await lockGrantAccount(tx, account.id), now, { requireVerified: false })) return { status: "ineligible" } as const;
    }
    if (!free) return { status: "full" } as const;
    const expiresAt = new Date(now.getTime() + INVITATION_VALID_MS);
    const invite = await tx.appInvitation.create({
      data: {
        email, name: account?.name || name || null, locale, kind: await identityKind(tx, account), accountId: account?.id,
        tokenHash: hashToken(token), delivery: "PENDING", attemptedAt: now, expiresAt,
        ...(offer?.success ? {
          grantState: "OFFERED", grantDays: GRANT_DAYS, grantReason: offer.data.reason, grantTicket: offer.data.ticket,
          grantBy: access.actor.email, grantUntil: expiresAt,
        } : {}),
      },
      select: { id: true, email: true, locale: true, revision: true },
    });
    await auditDelivery(tx, access, invite.id, "INVITE_ISSUED");
    if (offer) await recordAppAdminAudit(tx, access, { targetId: invite.id, targetType: "APP_INVITE", action: "PRO_GRANT", reason: "INVITE_OFFER", field: `${GRANT_DAYS} days` });
    return { status: "created", invite } as const;
  }, offer ? "ReadCommitted" : "RepeatableRead");
  await afterAuditedWrite();
  if (result.status !== "created") return result;
  await deliverInvitation(result.invite, token, access);
  return { status: "created", id: result.invite.id } as const;
}

export async function resendAppInvitation(id: string, revision: number) {
  const access = await requireAppAdmin("accounts:manage");
  if (!keyInput.safeParse(id).success || !revisionInput.safeParse(revision).success) return "invalid";
  const token = newSecret();
  const result = await retryInvitationTransaction(async tx => {
    if (!(await appAdmissionsGate(tx))) return { status: "paused" } as const;
    const invite = await tx.appInvitation.findUnique({ where: { id } });
    if (!invite || invite.revision !== revision || invite.acceptedAt || invitationState(invite) === "PENDING") return { status: "changed" } as const;
    const account = await lockedRecipient(tx, invite.email);
    if (!allowedIdentity(account, invite.email, invite.accountId)) return { status: "unavailable" } as const;
    const now = new Date();
    const updated = await tx.appInvitation.updateMany({
      where: { id, revision, acceptedAt: null },
      data: {
        revision: { increment: 1 }, tokenHash: hashToken(token), delivery: "PENDING", attemptedAt: now,
        expiresAt: new Date(now.getTime() + INVITATION_VALID_MS), accountId: account?.id ?? null,
        kind: await identityKind(tx, account), name: account?.name || invite.name,
        // A resend keeps the original seat limit of an offer (APP-122 §5); past it, the offer has lapsed.
        ...(invite.grantState === "OFFERED" && (!invite.grantUntil || invite.grantUntil <= now) ? { grantState: "LAPSED" } : {}),
      },
    });
    if (!updated.count) return { status: "changed" } as const;
    await auditDelivery(tx, access, id, "INVITE_RESENT");
    return { status: "sent", invite: { id, email: invite.email, locale: invite.locale, revision: revision + 1 } } as const;
  });
  await afterAuditedWrite();
  if (result.status !== "sent") return result.status;
  await deliverInvitation(result.invite, token, access);
  return "sent";
}

type CredentialCheck = "invalid" | "paused" | "differentAccount" | "signIn" | "setup" | "confirm";
const byToken = (token: string) => ({ tokenHash: hashToken(token), acceptedAt: null, expiresAt: { gt: new Date() } });

export async function checkAppInvitation(token: string, signedInId?: string): Promise<CredentialCheck> {
  if (!validToken.test(token)) return "invalid";
  const invite = await appDb().appInvitation.findUnique({ where: byToken(token), select: { email: true, accountId: true } });
  if (!invite) return "invalid";
  const account = await readRecipient(invite.email);
  if (!allowedIdentity(account, invite.email, invite.accountId)) return "invalid";
  if (signedInId && account?.id !== signedInId) return "differentAccount";
  if (!(await isAppAdmissionsOpen()) && await identityKind(appDb(), account) !== "APP") return "paused";
  if (account?.hasCredential && !account.emailVerifiedAt && signedInId !== account.id) return "signIn";
  return account?.hasCredential ? "confirm" : "setup";
}

type AcceptResult = "accepted" | "invalid" | "paused" | "differentAccount" | "signIn" | "consent" | "auth_failed" | string;

/**
 * Accept once. MySQL stores the new scrypt hash. PostgreSQL creates a confirmed Supabase Auth user first
 * (outside the transaction, it is an external call), then links it; if the link is refused the user is removed again.
 */
export async function acceptAppInvitation(token: string, password: string, terms: boolean, signedInId?: string): Promise<AcceptResult> {
  if (!validToken.test(token)) return "invalid";
  const postgres = usingAppPostgres();
  let authUserId: string | undefined;
  if (postgres && (await checkAppInvitation(token, signedInId)) === "setup") {
    const problem = supabasePasswordProblem(password);
    if (problem) return problem;
    if (!terms) return "consent";
    const invite = await appDb().appInvitation.findUnique({ where: byToken(token), select: { email: true, name: true, locale: true } });
    if (!invite) return "invalid";
    const { data, error } = await supabaseAdmin().auth.admin.createUser({
      email: invite.email, password, email_confirm: true,
      user_metadata: { name: invite.name ?? invite.email.split("@")[0], locale: invite.locale },
    });
    if (error || !data.user) return error?.code === "email_exists" ? "signIn" : "auth_failed";
    authUserId = data.user.id;
  }
  try {
    const result = await retryInvitationTransaction(tx => acceptInTransaction(tx, token, password, terms, signedInId, authUserId));
    if (result === "accepted") await afterAuditedWrite();
    else if (authUserId) await supabaseAdmin().auth.admin.deleteUser(authUserId).catch(() => {});
    return result;
  } catch (error) {
    if (authUserId) await supabaseAdmin().auth.admin.deleteUser(authUserId).catch(() => {});
    throw error;
  }
}

async function acceptInTransaction(
  tx: Prisma.TransactionClient, token: string, password: string, terms: boolean, signedInId: string | undefined, authUserId: string | undefined,
): Promise<AcceptResult> {
  const postgres = usingAppPostgres();
  const intakeOpen = await appAdmissionsGate(tx);
  const [row] = postgres
    ? await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "AppInvitation" WHERE "tokenHash" = ${hashToken(token)} FOR UPDATE`
    : await tx.$queryRaw<{ id: string }[]>`SELECT id FROM AppInvitation WHERE tokenHash = ${hashToken(token)} FOR UPDATE`;
  if (!row) return "invalid";
  const now = new Date();
  const invite = await tx.appInvitation.findUnique({ where: { id: row.id, acceptedAt: null, expiresAt: { gt: now } } });
  if (!invite) return "invalid";
  const account = await lockedRecipient(tx, invite.email);
  if (!allowedIdentity(account, invite.email, invite.accountId)) return "invalid";
  if (signedInId && account?.id !== signedInId) return "differentAccount";
  const kind = await identityKind(tx, account);
  if (!intakeOpen && kind !== "APP") return "paused";
  // An unverified registration can belong to someone who already chose a password for this address.
  if (account?.hasCredential && !account.emailVerifiedAt && signedInId !== account.id) return "signIn";

  let passwordHash: string | undefined;
  if (!account?.hasCredential) {
    if (postgres) {
      if (!authUserId) return "invalid"; // state changed after the pre-check
    } else {
      const problem = passwordProblem(password);
      if (problem) return problem;
      if (!terms) return "consent";
      passwordHash = hashPassword(password);
    }
  } else if (authUserId) return "invalid"; // someone set a credential meanwhile: drop the user created for this attempt
  const credential = postgres ? (authUserId ? { authUserId } : {}) : passwordHash ? { passwordHash, failedLogins: 0, lockedUntil: null } : {};
  const saved = account
    ? await tx.academyLearner.update({
      where: { id: account.id },
      data: { emailVerifiedAt: account.emailVerifiedAt ?? now, ...credential },
      select: { id: true },
    })
    : await tx.academyLearner.create({
      data: { email: invite.email, name: invite.name ?? invite.email.split("@")[0], locale: invite.locale, src: "app", emailVerifiedAt: now, ...credential },
      select: { id: true },
    });
  const grantState = invite.grantState === "OFFERED" ? await applyInvitationOffer(tx, invite, saved.id, now) : invite.grantState;
  await tx.appInvitation.update({
    where: { id: invite.id }, data: { accountId: saved.id, kind, name: account?.name || invite.name, acceptedAt: now, tokenHash: null, grantState },
  });
  await recordAppAdminAudit(tx, null, { targetId: invite.id, targetType: "APP_INVITE", action: "INVITE", reason: "INVITE_ACCEPTED", field: "email:verified" });
  return "accepted";
}

/**
 * The offer starts at acceptance (APP-122 §5) and is checked again now: past the original limit it lapsed; a trial,
 * subscription, checkout or running grant that appeared meanwhile suspends it. The seat it held passes to the grant.
 */
async function applyInvitationOffer(
  tx: Prisma.TransactionClient,
  invite: { id: string; grantUntil: Date | null; grantDays: number | null; grantReason: string | null; grantTicket: string | null; grantBy: string | null },
  accountId: string, now: Date,
) {
  if (!invite.grantUntil || now >= invite.grantUntil) return "LAPSED";
  if (grantConflict(await lockGrantAccount(tx, accountId), now)) return "SUSPENDED";
  const grant = await writeGrant(tx, {
    accountId, origin: "INVITE", reason: invite.grantReason ?? "INVITE_OFFER", ticketRef: invite.grantTicket, grantedBy: invite.grantBy ?? "",
    invitationId: invite.id, now, days: invite.grantDays ?? GRANT_DAYS,
  });
  await recordAppAdminAudit(tx, null, { targetId: accountId, action: "PRO_GRANT", reason: "INVITE_OFFER_APPLIED", field: `until ${grant.endsAt.toISOString().slice(0, 16)}Z` });
  return "APPLIED";
}

/** Withdraw a PRO offer that was not accepted yet; the invitation itself stays valid and the seat is freed. */
export async function withdrawInvitationOffer(id: string) {
  const access = await requireAppAdmin("accounts:manage");
  if (!keyInput.safeParse(id).success) return "invalid" as const;
  const result = await appDb().$transaction(async tx => {
    const updated = await tx.appInvitation.updateMany({ where: { id, grantState: "OFFERED", acceptedAt: null }, data: { grantState: "WITHDRAWN" } });
    if (!updated.count) return "changed" as const;
    await auditDelivery(tx as unknown as Prisma.TransactionClient, access, id, "INVITE_OFFER_WITHDRAWN");
    return "withdrawn" as const;
  });
  await afterAuditedWrite();
  return result;
}
