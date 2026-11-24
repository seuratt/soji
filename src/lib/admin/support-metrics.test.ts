import { describe, expect, it } from "vitest";
import { computeSupportMetrics, percentile, type EventRow, type TicketRow } from "./support-metrics";

const NOW = new Date("2026-11-24T12:00:00Z");
const H = 3_600_000;
const ago = (hours: number) => new Date(NOW.getTime() - hours * H);
const since = ago(24 * 7);

/**
 * Hand-calculated set: 6 ACCESS tickets answered after 1, 2, 3, 4, 5 and 10 h; 2 BILLING tickets after 1 and 3 h (below the
 * minimum group); 1 ticket without a reply; 1 old ticket opened before the period. Sorted waits (h): 1,1,2,3,3,4,5,10.
 *   median (nearest rank, n=8 → 4th) = 3 h · P90 (rank ceil(7.2)=8) = 10 h.
 */
const tickets: TicketRow[] = [];
const events: EventRow[] = [];
const add = (id: string, category: string, openedHoursAgo: number, replyAfter: number | null, status = "WAITING_CUSTOMER") => {
  tickets.push({ id, category, status, createdAt: ago(openedHoursAgo), resolvedAt: null });
  events.push({ ticketId: id, kind: "NOTE", actorKind: "OPERATOR", createdAt: ago(openedHoursAgo - 0.5) }); // notes never count
  if (replyAfter !== null) {
    events.push({ ticketId: id, kind: "REPLY", actorKind: "OPERATOR", createdAt: ago(openedHoursAgo - replyAfter) });
    events.push({ ticketId: id, kind: "REPLY", actorKind: "OPERATOR", createdAt: ago(openedHoursAgo - replyAfter - 1) });
  }
};
[1, 2, 3, 4, 5, 10].forEach((w, i) => add(`a${i}`, "ACCESS", 48, w));
add("b0", "BILLING", 30, 1);
add("b1", "BILLING", 30, 3);
add("n0", "TECHNICAL", 5, null, "NEW");
const old = { id: "old", category: "ACCESS", status: "RESOLVED", createdAt: ago(24 * 30), resolvedAt: ago(24) };

describe("support indicators (APP-146)", () => {
  it("uses nearest-rank percentiles", () => {
    expect([percentile([1, 2, 3, 4], 50), percentile([1, 2, 3, 4], 90), percentile([], 50)]).toEqual([2, 4, null]);
  });

  it("matches the hand-calculated response times, suppresses small groups and keeps notes out", () => {
    const resolves = Array.from({ length: 5 }, (_, i) => ({ ticketId: `r${i}`, kind: "RESOLVE", actorKind: "OPERATOR", createdAt: ago(10 + i) }));
    const m = computeSupportMetrics({
      since, now: NOW, tickets: [...tickets, old], openTickets: tickets.filter((t) => t.status !== "RESOLVED"),
      events: [...events, ...resolves, { ticketId: "old", kind: "REOPEN", actorKind: "ACCOUNT", createdAt: ago(5) }],
      invoiceEvents: [], notices: [],
    });
    expect(m.firstResponse).toMatchObject({ opened: 9, answered: 8, medianHours: 3, p90Hours: 10 });
    expect(m.firstResponse.byCategory.ACCESS).toEqual({ n: 6, medianHours: 3 });
    expect(m.firstResponse.byCategory.BILLING).toEqual({ n: 2, medianHours: null });
    expect(m.backlog).toEqual({ open: 9, unanswered: 1, byCategory: { ACCESS: 6, BILLING: 2, TECHNICAL: 1 } });
    expect(m.reopens).toEqual({ count: 1, resolved: 5, rate: 20 });
  });

  it("links a recovered invoice to an earlier notice without claiming the notice caused it, and admits missing delivery data", () => {
    const m = computeSupportMetrics({
      since, now: NOW, tickets: [], openTickets: [], events: [],
      invoiceEvents: [
        { type: "PAYMENT_FAILED", stripeRef: "in_1", at: ago(100) }, { type: "PAID", stripeRef: "in_1", at: ago(10) },
        { type: "PAYMENT_FAILED", stripeRef: "in_2", at: ago(90) }, { type: "PAID", stripeRef: "in_2", at: ago(20) },
        { type: "PAID", stripeRef: "in_3", at: ago(5) }, // never failed: not a recovery
        { type: "PAYMENT_FAILED", stripeRef: "in_4", at: ago(400) }, { type: "PAID", stripeRef: "in_4", at: ago(300) }, // before the period
      ],
      notices: [
        { kind: "PAYMENT_INSTRUCTIONS", reference: "in_1", state: "ACCEPTED", createdAt: ago(50) },
        { kind: "PAYMENT_INSTRUCTIONS", reference: "in_2", state: "ACCEPTED", createdAt: ago(15) }, // after the payment
        { kind: "PAYMENT_INSTRUCTIONS", reference: "in_9", state: "FAILED", createdAt: ago(30) },
      ],
    });
    expect(m.recovery).toEqual({ invoices: 2, withNoticeBefore: 1 });
    expect(m.delivery).toMatchObject({ notices: 3, accepted: 2, failed: 1, bounceRate: null, deliveryDataAvailable: false });
  });
});
