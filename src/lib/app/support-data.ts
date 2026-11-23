import type { Prisma } from "@prisma/client";

export const SUPPORT_CATEGORIES = ["ACCOUNT_ACCESS", "PAYMENTS", "MARKET_MATCH", "CV", "ACADEMY", "TECHNICAL", "OTHER"] as const;

/** Shared by the customer conversation and the self-service account export. */
export const publicSupportTicketSelect = {
  id: true, category: true, subject: true, status: true, contextKind: true, contextId: true,
  previousTicketId: true, createdAt: true, lastPublicAt: true, resolvedAt: true,
  events: {
    where: { message: { is: { visibility: "PUBLIC" } } },
    orderBy: { sequence: "asc" },
    select: { id: true, actorKind: true, createdAt: true, message: { select: { body: true } } },
  },
} satisfies Prisma.SupportTicketSelect;

const REOPEN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function canReopenSupportTicket(resolvedAt: Date | null, now: Date) {
  return resolvedAt !== null && now.getTime() - resolvedAt.getTime() < REOPEN_WINDOW_MS;
}
