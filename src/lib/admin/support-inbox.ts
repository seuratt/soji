import type { Prisma } from "@prisma/client";
import { requireAppAdmin } from "@/lib/admin/app-access";
import { parseAccountsReturn } from "./account-support-navigation";
import { appDb, usingAppPostgres } from "@/lib/app/db";
import { effectivePlan, grantActive } from "@/lib/app/entitlements";
import { readOperatorSupportTicket, SupportError } from "@/lib/app/support";
import { prisma } from "@/lib/prisma";
import { languages, parseInboxParams, type InboxFilters, type InboxParams } from "./support-inbox-config";

const PAGE_SIZE = 20;

function inboxWhere(filters: InboxFilters): Prisma.SupportTicketWhereInput {
  const conditions: Prisma.SupportTicketWhereInput[] = [];
  if (filters.account) conditions.push({ accountId: filters.account });
  switch (filters.view) {
    case "needs":
      conditions.push({ firstUnansweredAt: { not: null }, status: { notIn: ["RESOLVED", "WAITING_CUSTOMER"] } });
      break;
    case "unassigned":
      conditions.push({ assigneeId: null, status: { not: "RESOLVED" } });
      break;
    case "customer":
      conditions.push({ status: "WAITING_CUSTOMER" });
      break;
    case "team":
      conditions.push({ status: "WAITING_TEAM" });
      break;
    case "resolved":
      conditions.push({ status: "RESOLVED" });
      break;
  }
  if (filters.q) {
    const ref = filters.q.replace(/^SA-/i, "");
    const literalSubject = filters.q.replace(/[\\%_]/g, (character) => `\\${character}`);
    conditions.push({
      OR: [
        { subject: { contains: literalSubject, ...(usingAppPostgres() ? { mode: "insensitive" } as const : {}) } },
        ...(/^[a-z0-9-]+$/i.test(ref) ? [{ id: { equals: ref } }, { id: { endsWith: ref } }] : []),
      ],
    });
  }
  if (filters.status) conditions.push({ status: filters.status });
  if (filters.category) conditions.push({ category: filters.category });
  if (filters.assignee) conditions.push({ assigneeId: filters.assignee === "none" ? null : filters.assignee });
  if (filters.locale === "unknown") conditions.push({
    OR: [{ accountId: null }, { account: { locale: { notIn: Object.keys(languages).filter((key) => key !== "unknown") } } }],
  });
  else if (filters.locale) conditions.push({ account: { locale: filters.locale } });
  return { AND: conditions };
}

async function readSelection(ticketId: InboxParams["ticket"], accountId?: string) {
  if (typeof ticketId !== "string" || !/^[a-zA-Z0-9_-]{1,191}$/.test(ticketId)) return null;
  try {
    return await readOperatorSupportTicket(ticketId, accountId);
  } catch (error) {
    if (error instanceof SupportError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

async function readAccountContext(accountId: string) {
  const account = await appDb().academyLearner.findUnique({
    where: { id: accountId, deletedAt: null },
    select: {
      id: true, name: true, email: true, emailVerifiedAt: true, locale: true, stripeSubId: true,
      plan: true, trialEndsAt: true, trialUsedAt: true, currentPeriodEnd: true, cvChecksMonth: true, cvChecksUsed: true, proGrantEndsAt: true,
    },
  });
  if (!account) return null;
  const now = new Date();
  const effective = effectivePlan(account, now);
  const granted = effective !== "ACTIVE" && effective !== "PAST_DUE" && effective !== "CANCELED_UNTIL_END" && grantActive(account, now);
  return {
    id: account.id, name: account.name, email: account.email, verified: !!account.emailVerifiedAt, locale: account.locale,
    access: granted ? "PRO oferecido"
      : effective === "FREE" ? (account.trialUsedAt || account.proGrantEndsAt ? "Só de leitura" : "Gratuito") : effective === "TRIAL" ? "Em trial"
      : account.stripeSubId ? "Acesso PRO" : "Acesso interno",
    billing: account.stripeSubId ? (account.plan === "PAST_DUE" ? "Pagamento em atraso" : "Subscrição associada") : "Sem subscrição",
  };
}

export async function readSupportInbox(params: InboxParams) {
  const { actor } = await requireAppAdmin("support:operate");
  const db = appDb();
  const filters = parseInboxParams(params);
  const where = inboxWhere(filters);
  const [total, ticket, assignable] = await Promise.all([
    db.supportTicket.count({ where }),
    readSelection(params.ticket, filters.account),
    prisma.user.findMany({
      where: { appAdminCapabilities: { array_contains: "support:operate" } },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { id: true, name: true, email: true },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, filters.page);
  const known = new Set(assignable.map((person) => person.id));
  const historicalIds = ticket ? [...new Set([ticket.assigneeId, ...ticket.events.flatMap((event) => [event.operatorId, event.assigneeId])]
    .filter((id): id is string => !!id && !known.has(id)))] : [];
  const writable = true;
  const [rows, account, historical, external, deliveries] = await Promise.all([
    db.supportTicket.findMany({
      where, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      orderBy: filters.view === "needs" ? [{ firstUnansweredAt: "asc" }, { id: "asc" }] : [{ lastPublicAt: "desc" }, { id: "asc" }],
      select: {
        id: true, externalRequestId: true, subject: true, status: true, priority: true, lastPublicAt: true, firstUnansweredAt: true,
        account: { select: { name: true } },
      },
    }),
    ticket?.accountId ? readAccountContext(ticket.accountId) : null,
    historicalIds.length ? prisma.user.findMany({
      where: { id: { in: historicalIds } }, select: { id: true, name: true, email: true },
    }) : [],
    writable && ticket?.externalRequestId ? appDb().supportExternalRequest.findFirst({
      where: { id: ticket.externalRequestId, ticketId: ticket.id, verifiedAt: { not: null } },
      select: { email: true, locale: true, verifiedAt: true },
    }) : null,
    writable && ticket?.events.length ? appDb().supportDelivery.findMany({
      where: { eventId: { in: ticket.events.filter((event) => event.kind === "REPLY").map((event) => event.id) } },
      select: { eventId: true, emailState: true, attempts: true },
    }) : [],
  ]);
  const option = (person: (typeof assignable)[number]) => ({ id: person.id, label: person.name?.trim() || person.email });
  return {
    total, pages, filters: { ...filters, page }, ticket, account, external, deliveries, rows,
    requested: typeof params.ticket === "string" && !!params.ticket,
    assignable: assignable.map(option), staff: [...assignable, ...historical].map(option),
    operatorId: actor.id, writable, canViewAccounts: actor.capabilities.has("accounts:manage"), canViewSubscriptions: actor.capabilities.has("billing:read"), canConfigure: actor.capabilities.has("pilot:admin"),
    accountsReturn: actor.capabilities.has("accounts:manage") ? parseAccountsReturn(params.accountsReturn) : undefined,
  };
}
