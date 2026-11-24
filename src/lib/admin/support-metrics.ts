import { appDb } from "@/lib/app/db";

/**
 * APP-146 · Support indicators. Pure computation over plain rows, so the numbers can be checked by hand; a small loader reads
 * the rows for a period. Definitions are returned with the numbers and shown next to them. Groups under MIN_GROUP cases are
 * suppressed. Nothing here reads message text or personal data.
 */
export const MIN_GROUP = 5;
const HOUR = 3_600_000;

export type TicketRow = { id: string; category: string; status: string; createdAt: Date; resolvedAt: Date | null };
export type EventRow = { ticketId: string; kind: string; actorKind: string; createdAt: Date };
export type InvoiceEventRow = { type: string; stripeRef: string | null; at: Date };
export type NoticeRow = { reference: string | null; kind: string; state: string; createdAt: Date };

export function percentile(sorted: number[], p: number) {
  if (!sorted.length) return null;
  const rank = Math.ceil((p / 100) * sorted.length); // nearest-rank method
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1]!;
}
const hours = (ms: number) => Math.round((ms / HOUR) * 10) / 10;

export function computeSupportMetrics(input: {
  since: Date; now: Date; tickets: TicketRow[]; openTickets: TicketRow[]; events: EventRow[];
  invoiceEvents: InvoiceEventRow[]; notices: NoticeRow[];
}) {
  const { since, tickets, events } = input;
  // First response: the first public operator reply after the ticket opened (internal notes do not count).
  const firstReply = new Map<string, Date>();
  for (const e of [...events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    if (e.kind === "REPLY" && e.actorKind === "OPERATOR" && !firstReply.has(e.ticketId)) firstReply.set(e.ticketId, e.createdAt);
  }
  const opened = tickets.filter((t) => t.createdAt >= since);
  const waits = opened.flatMap((t) => (firstReply.has(t.id) ? [firstReply.get(t.id)!.getTime() - t.createdAt.getTime()] : [])).sort((a, b) => a - b);
  const byCategory = new Map<string, number[]>();
  for (const t of opened) if (firstReply.has(t.id)) {
    const list = byCategory.get(t.category) ?? [];
    list.push(firstReply.get(t.id)!.getTime() - t.createdAt.getTime());
    byCategory.set(t.category, list);
  }
  const reopens = events.filter((e) => e.kind === "REOPEN" && e.createdAt >= since).length;
  const resolved = events.filter((e) => e.kind === "RESOLVE" && e.createdAt >= since).length;

  // Recovery: an invoice that failed and was later paid, paid inside the period. A notice sent before the payment is
  // reported as "had a notice", never as the cause.
  const failedAt = new Map<string, Date>();
  const recoveries: { invoice: string; paidAt: Date }[] = [];
  for (const e of [...input.invoiceEvents].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    if (!e.stripeRef) continue;
    if (e.type === "PAYMENT_FAILED" && !failedAt.has(e.stripeRef)) failedAt.set(e.stripeRef, e.at);
    if (e.type === "PAID" && failedAt.has(e.stripeRef) && e.at >= since) recoveries.push({ invoice: e.stripeRef, paidAt: e.at });
  }
  const sentNotice = (invoice: string, before: Date) => input.notices.some((n) =>
    n.kind === "PAYMENT_INSTRUCTIONS" && n.reference === invoice && ["ACCEPTED", "DELIVERED"].includes(n.state) && n.createdAt < before);
  const periodNotices = input.notices.filter((n) => n.createdAt >= since);
  const confirmed = periodNotices.filter((n) => n.state === "DELIVERED" || n.state === "BOUNCED");

  return {
    backlog: {
      open: input.openTickets.length,
      unanswered: input.openTickets.filter((t) => !firstReply.has(t.id)).length,
      byCategory: Object.fromEntries([...new Set(input.openTickets.map((t) => t.category))].map((c) => [c, input.openTickets.filter((t) => t.category === c).length])),
    },
    firstResponse: {
      opened: opened.length, answered: waits.length,
      medianHours: waits.length ? hours(percentile(waits, 50)!) : null,
      p90Hours: waits.length >= MIN_GROUP ? hours(percentile(waits, 90)!) : null,
      byCategory: Object.fromEntries([...byCategory].map(([c, list]) => {
        const sorted = list.sort((a, b) => a - b);
        return [c, { n: sorted.length, medianHours: sorted.length >= MIN_GROUP ? hours(percentile(sorted, 50)!) : null }];
      })),
    },
    reopens: { count: reopens, resolved, rate: resolved >= MIN_GROUP ? Math.round((reopens / resolved) * 1000) / 10 : null },
    recovery: {
      invoices: recoveries.length,
      withNoticeBefore: recoveries.filter((r) => sentNotice(r.invoice, r.paidAt)).length,
    },
    delivery: {
      notices: periodNotices.length,
      accepted: periodNotices.filter((n) => n.state === "ACCEPTED").length,
      failed: periodNotices.filter((n) => n.state === "FAILED" || n.state === "UNKNOWN").length,
      bounced: periodNotices.filter((n) => n.state === "BOUNCED").length,
      bounceRate: confirmed.length >= MIN_GROUP ? Math.round((confirmed.filter((n) => n.state === "BOUNCED").length / confirmed.length) * 1000) / 10 : null,
      // The mail provider does not report delivery yet: say so instead of showing 0 %.
      deliveryDataAvailable: confirmed.length > 0,
    },
  };
}

export async function readSupportMetrics(days: number, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  const db = appDb();
  try {
    const [tickets, openTickets, invoiceEvents, notices] = await Promise.all([
      db.supportTicket.findMany({ where: { createdAt: { gte: since } }, select: { id: true, category: true, status: true, createdAt: true, resolvedAt: true } }),
      db.supportTicket.findMany({ where: { status: { not: "RESOLVED" } }, select: { id: true, category: true, status: true, createdAt: true, resolvedAt: true } }),
      db.subEvent.findMany({ where: { type: { in: ["PAYMENT_FAILED", "PAID"] }, at: { gte: new Date(since.getTime() - 60 * 86_400_000) } }, select: { type: true, stripeRef: true, at: true } }),
      db.serviceMessage.findMany({ where: { createdAt: { gte: new Date(since.getTime() - 60 * 86_400_000) } }, select: { reference: true, kind: true, state: true, createdAt: true } }),
    ]);
    const ids = [...new Set([...tickets, ...openTickets].map((t) => t.id))];
    const events = ids.length ? await db.supportEvent.findMany({
      where: { ticketId: { in: ids } }, select: { ticketId: true, kind: true, actorKind: true, createdAt: true },
    }) : [];
    // Reopen/resolve counts cover every ticket touched in the period, not only new ones.
    const touched = await db.supportEvent.findMany({ where: { createdAt: { gte: since }, kind: { in: ["REOPEN", "RESOLVE"] }, ticketId: { notIn: ids } }, select: { ticketId: true, kind: true, actorKind: true, createdAt: true } });
    return { available: true as const, days, ...computeSupportMetrics({ since, now, tickets, openTickets, events: [...events, ...touched], invoiceEvents, notices }) };
  } catch (error) {
    console.error("[admin] support metrics unavailable", error instanceof Error ? error.message : error);
    return { available: false as const, days };
  }
}
