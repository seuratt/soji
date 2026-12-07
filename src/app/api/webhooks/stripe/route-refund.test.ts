import { beforeEach, describe, expect, it, vi } from "vitest";

/** APP-555 round 2 (N-M4): a refunded SOJI Pro subscription payment runs the same work on the MySQL and PostgreSQL paths. */
const h = vi.hoisted(() => ({
  postgres: false,
  work: vi.fn(async () => {}),
  appRefundWork: vi.fn(),
  record: vi.fn(),
  stripeEvent: vi.fn(async () => ({})),
}));
const event = { id: "evt_1", type: "charge.refunded", livemode: false, created: 1, data: { object: { payment_intent: "pi_1", refunded: true } } };
vi.mock("@/lib/cv/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent: () => event }, checkout: { sessions: { list: async () => ({ data: [] }) } } }),
}));
vi.mock("@/lib/app/db", () => ({ usingAppPostgres: () => h.postgres, recordPostgresStripeEvent: h.record, stripeTransaction: () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: { cvReview: { findFirst: async () => null }, stripeEvent: { create: h.stripeEvent, delete: async () => ({}) } } }));
vi.mock("@/lib/app/maintenance", () => ({ readMaintenance: async () => ({ on: false }) }));
vi.mock("@/lib/app/stripe-event-scope", () => ({ appRelated: async () => true }));
vi.mock("@/lib/app/founder-bonus", () => ({ appRefundWork: h.appRefundWork }));
vi.mock("@/lib/app/billing-sync", () => ({ handleAppCheckout: vi.fn(), handleAppInvoice: vi.fn(), isAppSubscription: () => true, syncSubscription: vi.fn() }));
vi.mock("@/lib/app/checkout-reconcile", () => ({ releaseCheckout: vi.fn() }));
vi.mock("@/lib/cv/events", () => ({ transition: vi.fn() }));
vi.mock("@/lib/cv/mark-paid", () => ({ markPaid: vi.fn() }));
vi.mock("@/lib/academy/payments", () => ({ finishAcademyPaid: vi.fn(), finishAcademyRefunded: vi.fn(), markAcademyPaid: vi.fn(), markAcademyRefunded: vi.fn() }));

import { POST } from "./route";

const call = () => POST(new Request("http://x.test/api/webhooks/stripe", { method: "POST", body: "{}", headers: { "stripe-signature": "t=1,v1=x" } }));

beforeEach(() => {
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_only");
  h.work.mockClear();
  h.record.mockReset().mockImplementation(async (_e: unknown, work: () => Promise<void>) => (await work(), "recorded"));
  h.appRefundWork.mockReset().mockResolvedValue(h.work);
  h.stripeEvent.mockClear();
});

describe("charge.refunded for a SOJI Pro subscription", () => {
  it("PostgreSQL: the founder-bonus work runs inside recordPostgresStripeEvent", async () => {
    h.postgres = true;
    expect((await call()).status).toBe(200);
    expect(h.appRefundWork).toHaveBeenCalledWith("pi_1", expect.anything(), new Date(1000));
    expect(h.record).toHaveBeenCalledWith(event, h.work);
    expect(h.work).toHaveBeenCalledTimes(1);
    expect(h.stripeEvent).not.toHaveBeenCalled();
  });
  it("MySQL: the same work runs after the event is recorded", async () => {
    h.postgres = false;
    expect((await call()).status).toBe(200);
    expect(h.stripeEvent).toHaveBeenCalled();
    expect(h.work).toHaveBeenCalledTimes(1);
    expect(h.record).not.toHaveBeenCalled();
  });
  it("not a SOJI Pro payment: no work, nothing recorded on the App path", async () => {
    h.postgres = true;
    h.appRefundWork.mockResolvedValue(null);
    await call();
    expect(h.record).not.toHaveBeenCalled();
    expect(h.work).not.toHaveBeenCalled();
  });
});
