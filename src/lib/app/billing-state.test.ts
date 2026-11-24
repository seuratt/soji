import { describe, expect, it } from "vitest";
import { classifyInvoice, projectInvoice, projectSubscription, type InvoiceShape, type SubShape } from "./billing-state";

const T = 1_795_000_000; // seconds
const sub = (o: Partial<SubShape> = {}, interval = "month", count = 1): SubShape => ({
  id: "sub_1", status: "active", cancel_at_period_end: false, canceled_at: null,
  items: { data: [{ current_period_start: T, current_period_end: T + 30 * 86_400, price: { id: "price_m", unit_amount: 1900, currency: "eur", recurring: { interval, interval_count: count } } }] },
  ...o,
});
const inv = (o: Partial<InvoiceShape> = {}): InvoiceShape => ({
  id: "in_1", status: "paid", amount_paid: 1900, amount_due: 1900, currency: "eur", created: T, attempt_count: 1,
  next_payment_attempt: null, billing_reason: "subscription_cycle", parent: { subscription_details: { subscription: "sub_1" } }, ...o,
});

describe("projectSubscription (APP-138)", () => {
  it("reads cadence, price and period from the Stripe item", () => {
    expect(projectSubscription(sub())).toMatchObject({ cadence: "MONTHLY", amountCents: 1900, currency: "EUR", priceId: "price_m", periodEnd: new Date((T + 30 * 86_400) * 1000) });
    expect(projectSubscription(sub({}, "year")).cadence).toBe("YEARLY");
    expect(projectSubscription(sub({}, "month", 3)).cadence).toBe("OTHER");
  });

  it("falls back to the subscription period on older API versions and keeps cancellation facts", () => {
    const legacy = sub({ current_period_end: T + 99, cancel_at_period_end: true, canceled_at: T, status: "active" });
    legacy.items.data[0] = { price: legacy.items.data[0].price };
    expect(projectSubscription(legacy)).toMatchObject({ periodEnd: new Date((T + 99) * 1000), cancelAtPeriodEnd: true, canceledAt: new Date(T * 1000) });
  });
});

describe("classifyInvoice (APP-138)", () => {
  it("separates settled, zero, recovered, failure, retry, one-off and open", () => {
    expect(classifyInvoice(inv(), true)).toBe("PAID");
    expect(classifyInvoice(inv({ amount_paid: 0 }), true)).toBe("ZERO");
    expect(classifyInvoice(inv({ attempt_count: 3 }), true)).toBe("RECOVERED");
    expect(classifyInvoice(inv({ status: "open" }), false)).toBe("FAILED");
    expect(classifyInvoice(inv({ status: "open", attempt_count: 2 }), false)).toBe("RETRY");
    expect(classifyInvoice(inv({ parent: null, subscription: null }), true)).toBe("ONE_OFF");
    expect(classifyInvoice(inv({ billing_reason: "manual" }), true)).toBe("ONE_OFF");
    expect(classifyInvoice(inv({ status: "open" }), null)).toBe("OPEN");
    expect(classifyInvoice(inv({ subscription: "sub_legacy", parent: null }), true)).toBe("PAID");
  });

  it("shows the next attempt only while Stripe will retry, and the amount due on a failure", () => {
    expect(projectInvoice(inv({ status: "open", next_payment_attempt: T + 3600, amount_due: 2400 }), false))
      .toMatchObject({ invoiceKind: "FAILED", nextAttemptAt: new Date((T + 3600) * 1000), invoiceAmountCents: 2400 });
    expect(projectInvoice(inv({ next_payment_attempt: T + 3600, attempt_count: 2 }), true))
      .toMatchObject({ invoiceKind: "RECOVERED", nextAttemptAt: null, invoiceStatus: "paid" });
  });
});
