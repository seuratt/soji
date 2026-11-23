import { Prisma } from "@prisma/client";
import { z } from "zod";
import { hashPassword, hashToken, newSecret, passwordProblem } from "@/lib/academy/crypto";
import { recordAppAdminAudit, requireMysqlAppAdminWrites } from "@/lib/admin/app-audit";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/site";
import { academyOnlyAccount } from "./account-scope";
import { appLocale, appPath } from "./copy";
import { invitationCopy } from "./copy-invitations";
import { appDb, usingAppPostgres } from "./db";
import { invitationState, INVITATION_VALID_MS } from "./invitation-status";
import { isSupportPilotIntakeOpen, lockSupportPilotIntake } from "./settings";

const recipientInput = z.object({
  email: z.string().trim().toLowerCase().max(190).pipe(z.email()),
  name: z.string().trim().max(120),
  locale: z.enum(["pt", "en", "es"]),
});
const validToken = /^[a-f0-9]{64}$/;
const keyInput = z.string().regex(/^[a-zA-Z0-9_-]{1,191}$/);
const revisionInput = z.number().int().positive().max(2_147_483_646);

const identitySelect = { id: true, email: true, name: true, deletedAt: true, emailVerifiedAt: true, passwordHash: true } satisfies Prisma.AcademyLearnerSelect;
type Identity = Prisma.AcademyLearnerGetPayload<{ select: typeof identitySelect }>;
type Access = Awaited<ReturnType<typeof requireAppAdmin>>;
type InviteAction = "INVITE_ISSUED" | "INVITE_RESENT" | "INVITE_SENT" | "INVITE_FAILED" | "INVITE_UNKNOWN";

function auditDelivery(tx: Prisma.TransactionClient, access: Access, id: string, reason: InviteAction, outcome?: "FAILED" | "UNKNOWN") {
  return recordAppAdminAudit(tx, access, { targetId: id, targetType: "APP_INVITE", action: "INVITE", reason, outcome });
}

function allowedIdentity(account: Identity | null, email: string, accountId: string | null) {
  if (accountId && account?.id !== accountId) return false;
  return !account || (!account.deletedAt && account.email.trim().toLowerCase() === email);
}

async function lockedRecipient(tx: Prisma.TransactionClient, email: string) {
  const [recipient] = await tx.$queryRaw<Identity[]>`
    SELECT id, email, name, deletedAt, emailVerifiedAt, passwordHash FROM AcademyLearner WHERE email = ${email} FOR UPDATE
  `;
  return recipient ?? null;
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
  await prisma.$transaction(async tx => {
    const updated = await tx.appInvitation.updateMany({
      where: { id: invite.id, revision: invite.revision },
      data: { delivery, ...(delivery === "FAILED" ? { tokenHash: null } : {}) },
    });
    if (updated.count) await auditDelivery(tx, access, invite.id, `INVITE_${delivery}`, delivery === "SENT" ? undefined : delivery);
  });
}

async function retryInvitationTransaction<T>(apply: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(apply, { isolationLevel: "RepeatableRead" });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P2002", "P2034"].includes(error.code) || attempt >= 2) throw error;
    }
  }
}

export async function issueAppInvitation(raw: unknown) {
  const access = await requireAppAdmin("accounts:manage");
  requireMysqlAppAdminWrites();
  const parsed = recipientInput.safeParse(raw);
  if (!parsed.success) return { status: "invalid" } as const;
  const { email, name, locale } = parsed.data;
  const token = newSecret();
  const result = await retryInvitationTransaction(async tx => {
    if (!(await lockSupportPilotIntake(tx))) return { status: "paused" } as const;
    const existing = await tx.appInvitation.findUnique({ where: { email }, select: { id: true, email: true } });
    if (existing) return existing.email === email ? { status: "duplicate", id: existing.id } as const : { status: "unavailable" } as const;

    const account = await lockedRecipient(tx, email);
    if (!allowedIdentity(account, email, null)) return { status: "unavailable" } as const;
    const now = new Date();
    const invite = await tx.appInvitation.create({
      data: {
        email, name: account?.name || name || null, locale, kind: await identityKind(tx, account), accountId: account?.id,
        tokenHash: hashToken(token), delivery: "PENDING", attemptedAt: now, expiresAt: new Date(now.getTime() + INVITATION_VALID_MS),
      },
      select: { id: true, email: true, locale: true, revision: true },
    });
    await auditDelivery(tx, access, invite.id, "INVITE_ISSUED");
    return { status: "created", invite } as const;
  });
  if (result.status !== "created") return result;
  await deliverInvitation(result.invite, token, access);
  return { status: "created", id: result.invite.id } as const;
}

export async function resendAppInvitation(id: string, revision: number) {
  const access = await requireAppAdmin("accounts:manage");
  requireMysqlAppAdminWrites();
  if (!keyInput.safeParse(id).success || !revisionInput.safeParse(revision).success) return "invalid";
  const token = newSecret();
  const result = await retryInvitationTransaction(async tx => {
    if (!(await lockSupportPilotIntake(tx))) return { status: "paused" } as const;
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
      },
    });
    if (!updated.count) return { status: "changed" } as const;
    await auditDelivery(tx, access, id, "INVITE_RESENT");
    return { status: "sent", invite: { id, email: invite.email, locale: invite.locale, revision: revision + 1 } } as const;
  });
  if (result.status !== "sent") return result.status;
  await deliverInvitation(result.invite, token, access);
  return "sent";
}

type CredentialCheck = "invalid" | "paused" | "differentAccount" | "signIn" | "setup" | "confirm";
const byToken = (token: string) => ({ tokenHash: hashToken(token), acceptedAt: null, expiresAt: { gt: new Date() } });

export async function checkAppInvitation(token: string, signedInId?: string): Promise<CredentialCheck> {
  if (usingAppPostgres() || !validToken.test(token)) return "invalid";
  const invite = await prisma.appInvitation.findUnique({ where: byToken(token), select: { email: true, accountId: true } });
  if (!invite) return "invalid";
  const account = await appDb().academyLearner.findUnique({ where: { email: invite.email }, select: identitySelect });
  if (!allowedIdentity(account, invite.email, invite.accountId)) return "invalid";
  if (signedInId && account?.id !== signedInId) return "differentAccount";
  if (!(await isSupportPilotIntakeOpen()) && await identityKind(appDb(), account) !== "APP") return "paused";
  if (account?.passwordHash && !account.emailVerifiedAt && signedInId !== account.id) return "signIn";
  return account?.passwordHash ? "confirm" : "setup";
}

export async function acceptAppInvitation(token: string, password: string, terms: boolean, signedInId?: string) {
  if (usingAppPostgres() || !validToken.test(token)) return "invalid";
  return retryInvitationTransaction(async tx => {
    const intakeOpen = await lockSupportPilotIntake(tx);
    const [row] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM AppInvitation WHERE tokenHash = ${hashToken(token)} FOR UPDATE
    `;
    if (!row) return "invalid";
    const now = new Date();
    const invite = await tx.appInvitation.findUnique({
      where: { id: row.id, acceptedAt: null, expiresAt: { gt: now } },
    });
    if (!invite) return "invalid";
    const account = await lockedRecipient(tx, invite.email);
    if (!allowedIdentity(account, invite.email, invite.accountId)) return "invalid";
    if (signedInId && account?.id !== signedInId) return "differentAccount";
    const kind = await identityKind(tx, account);
    if (!intakeOpen && kind !== "APP") return "paused";
    // An unverified registration can belong to someone who already chose a password for this address.
    if (account?.passwordHash && !account.emailVerifiedAt && signedInId !== account.id) return "signIn";

    let passwordHash: string | undefined;
    if (!account?.passwordHash) {
      const problem = passwordProblem(password);
      if (problem) return problem;
      if (!terms) return "consent";
      passwordHash = hashPassword(password);
    }
    const saved = account
      ? await tx.academyLearner.update({
        where: { id: account.id },
        data: { emailVerifiedAt: account.emailVerifiedAt ?? now, ...(passwordHash ? { passwordHash, failedLogins: 0, lockedUntil: null } : {}) },
        select: { id: true },
      })
      : await tx.academyLearner.create({
        data: { email: invite.email, name: invite.name ?? invite.email.split("@")[0], locale: invite.locale, src: "app", passwordHash, emailVerifiedAt: now },
        select: { id: true },
      });
    await tx.appInvitation.update({
      where: { id: invite.id }, data: { accountId: saved.id, kind, name: account?.name || invite.name, acceptedAt: now, tokenHash: null },
    });
    await tx.adminAccessLog.create({
      data: {
        adminEmail: "", capability: "email:verified", accountId: invite.id, targetType: "APP_INVITE",
        action: "INVITE", reason: "INVITE_ACCEPTED", outcome: "APPLIED",
      },
    });
    return "accepted";
  });
}
