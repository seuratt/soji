import { Prisma } from "@prisma/client";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { asPlan } from "@/lib/app/account";
import { getEntitlement, type AccountLike } from "@/lib/app/entitlements";
import { invitationState } from "@/lib/app/invitation-status";
import { grantConflict, grantStatus, pendingOffer } from "@/lib/app/pro-grant";
import { billingSummary } from "@/lib/app/billing-state";
import { previewServiceMessage, serviceHistory } from "@/lib/app/service-messages";
import { readModuleDiagnostics } from "./module-diagnostics";
import { subscriptionChanges } from "@/lib/app/subscription-changes";
import { invitationSummarySelect } from "./app-invitations";
import { requireAppAdmin } from "./app-access";
import { afterAuditedWrite, recordAppAdminAudit } from "./app-audit";
import { parseInboxTicketId } from "./support-inbox-config";

const shortDate = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Lisbon" });

export function summarizeSubscriberAccess(
  account: AccountLike & { stripeSubId: string | null },
  now = new Date(),
) {
  const { plan, readOnly, plus, granted, grantEndsAt } = getEntitlement(account, now);
  // APP-136: offered PRO is shown on its own, never as a subscription (contract label "PRO oferecido até [data]").
  if (granted && grantEndsAt) {
    return { plan, label: `PRO oferecido até ${shortDate.format(grantEndsAt)}`, tone: "success",
      reason: "Acesso oferecido pela equipa, sem cobrança nem renovação." } as const;
  }
  switch (plan) {
    case "FREE":
      return {
        plan, label: readOnly ? "Só de leitura" : "Gratuito", tone: "neutral",
        reason: account.proGrantEndsAt && account.proGrantEndsAt <= now && asPlan(account.plan) === "FREE" ? "O PRO oferecido terminou."
          : account.plan === "TRIAL" ? "O período de trial terminou."
          : asPlan(account.plan) !== "FREE" ? "O período de acesso PRO terminou."
            : readOnly ? "O acesso anterior terminou e os dados continuam consultáveis." : "Acesso ao plano gratuito.",
      } as const;
    case "TRIAL":
      return { plan, label: "Em trial", tone: "info", reason: "Acesso durante o período experimental." } as const;
    case "PAST_DUE":
      return { plan, label: plus ? "PRO+ · Pagamento em atraso" : "PRO · Pagamento em atraso", tone: "warning",
        reason: "O acesso mantém-se durante a regularização do pagamento." } as const;
    case "CANCELED_UNTIL_END":
      return { plan, label: plus ? "PRO+ · Cancelamento agendado" : "PRO · Cancelamento agendado", tone: "warning",
        reason: "O acesso mantém-se até ao fim do período em vigor." } as const;
    case "ACTIVE":
      return { plan, label: plus ? "PRO+ ativo" : "PRO ativo", tone: "success",
        reason: account.stripeSubId ? "Acesso com subscrição associada." : "Acesso sem subscrição associada." } as const;
  }
}

const auditSelect = {
  id: true, adminEmail: true, capability: true, targetType: true, accountId: true,
  reason: true, outcome: true, action: true, field: true, at: true,
} satisfies Prisma.AdminAccessLogSelect;
type AuditRow = Prisma.AdminAccessLogGetPayload<{ select: typeof auditSelect }>;
const AUDIT_LIMIT = 30;
const auditOrder = [{ at: "desc" }, { id: "desc" }] satisfies Prisma.AdminAccessLogOrderByWithRelationInput[];

/** Ticket audit uses its target ID. Join through ownership so older events are included without copying identifiers. */
async function readSubscriberAudit(accountId: string) {
  if (!usingAppPostgres()) {
    const columns = Prisma.sql`a.id, a.adminEmail, a.capability, a.targetType, a.accountId, a.reason, a.outcome, a.action, a.field, a.at`;
    return prisma.$queryRaw<AuditRow[]>`
      SELECT ${columns} FROM AdminAccessLog a
      WHERE a.targetType = 'ACCOUNT' AND a.accountId = ${accountId}
      UNION ALL
      SELECT ${columns} FROM SupportTicket s
      JOIN AdminAccessLog a ON a.accountId = s.id AND a.targetType = 'SUPPORT_TICKET'
      WHERE s.accountId = ${accountId}
      UNION ALL
      SELECT ${columns} FROM AppInvitation i
      JOIN AdminAccessLog a ON a.accountId = i.id AND a.targetType = 'APP_INVITE'
      WHERE i.accountId = ${accountId}
      ORDER BY at DESC, id DESC LIMIT ${AUDIT_LIMIT}
    `;
  }

  // PostgreSQL: App objects and the admin audit live in different databases. Copy pending receipts first.
  await afterAuditedWrite();
  const invites = await appDb().appInvitation.findMany({ where: { accountId }, select: { id: true } });
  const rows = await prisma.adminAccessLog.findMany({
    where: { OR: [{ targetType: "ACCOUNT", accountId }, { targetType: "APP_INVITE", accountId: { in: invites.map((i) => i.id) } }] },
    select: auditSelect, orderBy: auditOrder, take: AUDIT_LIMIT,
  });
  const db = appDb();
  let cursor: string | undefined;
  for (;;) {
    const batch = await db.supportTicket.findMany({
      where: { accountId, ...(cursor ? { id: { gt: cursor } } : {}) },
      select: { id: true }, orderBy: { id: "asc" }, take: 500,
    });
    if (!batch.length) break;
    rows.push(...await prisma.adminAccessLog.findMany({
      where: { targetType: "SUPPORT_TICKET", accountId: { in: batch.map(ticket => ticket.id) } },
      select: auditSelect, orderBy: auditOrder, take: AUDIT_LIMIT,
    }));
    rows.sort((a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1));
    rows.splice(AUDIT_LIMIT);
    cursor = batch.at(-1)?.id;
  }
  return rows;
}

export async function readSubscriberFile(id: string, originatingTicket?: string | string[]) {
  const access = await requireAppAdmin("accounts:manage", "support:operate", "billing:read");
  const { capabilities } = access.actor;
  const canManage = capabilities.has("accounts:manage");
  const canSupport = capabilities.has("support:operate");
  const canReadBilling = capabilities.has("billing:read");
  const canReadAudit = capabilities.has("pilot:admin");
  const writesAvailable = true;
  const canEdit = writesAvailable && canManage;
  const canCredit = writesAvailable && capabilities.has("billing:write");
  const canSendPayment = capabilities.has("billing:write");
  const canSendService = canSupport || canManage;
  const db = appDb();
  const account = await db.academyLearner.findUnique({
    where: { id, deletedAt: null },
    select: {
      id: true, name: true, email: true, emailVerifiedAt: true, plan: true, tier: true, createdAt: true,
      trialEndsAt: true, trialUsedAt: true, currentPeriodEnd: true, cvChecksUsed: true, cvChecksMonth: true,
      stripeSubId: true, checkoutRef: true, creditMonths: canReadBilling, proGrantEndsAt: true, deletedAt: true,
      locale: true, timezone: canManage, onboardingStep: canManage, waitlistAt: canManage,
    },
  });
  if (!account) notFound();
  await recordAppAdminAudit(prisma, access, { targetId: id, action: "VIEW", reason: "SUBSCRIBER_FILE" });
  const candidate = canSupport ? parseInboxTicketId(originatingTicket) : undefined;
  const now = new Date();
  const [profile, events, apps, weekly, audit, conversations, conversationCount, sourceTicket, invitation, grants, offer, billingState] = await Promise.all([
    canManage ? db.proProfile.findUnique({ where: { accountId: id }, select: { headline: true, country: true, targetField: true, targetRoles: true } }) : null,
    canReadBilling ? db.subEvent.findMany({
      where: { accountId: id }, orderBy: [{ at: "desc" }, { id: "desc" }], take: 50,
      select: { id: true, at: true, type: true, amountCents: true, stripeRef: true },
    }) : [],
    canManage ? db.proApplication.groupBy({ by: ["status"], where: { accountId: id }, _count: true }) : [],
    canManage ? db.weeklyMatch.findMany({ where: { accountId: id }, orderBy: { weekOf: "desc" }, take: 8, select: { id: true, weekOf: true, status: true } }) : [],
    canReadAudit ? readSubscriberAudit(id) : [],
    canSupport ? db.supportTicket.findMany({
      where: { accountId: id }, orderBy: [{ lastPublicAt: "desc" }, { id: "desc" }], take: 6,
      select: { id: true, subject: true, status: true, category: true, lastPublicAt: true },
    }) : [],
    canSupport || canManage ? db.supportTicket.count({ where: { accountId: id, status: { not: "RESOLVED" } } }) : null,
    candidate ? db.supportTicket.findFirst({ where: { id: candidate, accountId: id }, select: { id: true } }) : null,
    canEdit ? appDb().appInvitation.findFirst({
      where: { accountId: id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: invitationSummarySelect,
    }) : null,
    canManage ? db.proGrant.findMany({
      where: { accountId: id }, orderBy: [{ startsAt: "desc" }, { id: "desc" }], take: 10,
      select: { id: true, origin: true, reason: true, ticketRef: true, grantedBy: true, startsAt: true, endsAt: true, revokedAt: true, revokedBy: true, revokeReason: true },
    }) : [],
    canManage ? pendingOffer(db as unknown as Prisma.TransactionClient, account.email, now) : null,
    canReadBilling ? db.billingState.findUnique({ where: { accountId: id } }) : null,
  ]);

  const accessSummary = summarizeSubscriberAccess(account, now);
  const conflict = grantConflict(account, now);
  const {
    name, email, emailVerifiedAt, plan, createdAt, trialEndsAt, currentPeriodEnd, locale, timezone,
    onboardingStep, waitlistAt, creditMonths, stripeSubId, checkoutRef,
  } = account;
  return {
    account: { name, email, emailVerifiedAt, plan, createdAt, trialEndsAt, currentPeriodEnd, locale, timezone, onboardingStep, waitlistAt, creditMonths },
    accessSummary, profile, events, apps, weekly, conversations, conversationCount,
    invitation: invitation ? { ...invitation, state: invitationState(invitation) } : null,
    sourceTicketId: sourceTicket?.id, canManage, canEdit, canCredit, canSupport, canReadBilling, canReadAudit,
    subscription: {
      associated: !!stripeSubId, checkoutPending: !!checkoutRef, reference: canReadBilling ? stripeSubId : undefined,
    },
    billing: canReadBilling ? billingSummary(billingState) : undefined,
    canChangeBilling: capabilities.has("billing:write") && !!stripeSubId,
    subscriptionChanges: canReadBilling ? await subscriptionChanges(id) : [],
    diagnostics: canSupport || canManage ? await readModuleDiagnostics(id, now) : undefined,
    canRequeue: capabilities.has("pilot:admin"),
    service: canSendService || canSendPayment ? {
      history: await serviceHistory(id, email),
      previews: [
        ...(canSendPayment ? [await previewServiceMessage(id, "PAYMENT_INSTRUCTIONS")] : []),
        ...(canSendService ? [await previewServiceMessage(id, "VERIFY_EMAIL")] : []),
      ],
    } : undefined,
    proGrant: {
      rows: grants.map((g) => ({ ...g, status: grantStatus(g, now) })),
      active: grants.some((g) => grantStatus(g, now) === "ACTIVE"),
      // The dialog states the predictable effect before confirming (APP-122 §5 "Revogação"/"Cobrança").
      conflict: conflict === "granted" ? null : conflict ?? (offer ? "offered" as const : null),
      pendingInvite: offer?.id ?? null,
    },
    audit: audit.map(row => ({ ...row, field: row.action === "CREDIT" && !canReadBilling ? null : row.field })),
  };
}
