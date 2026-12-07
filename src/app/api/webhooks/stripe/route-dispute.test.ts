import { beforeEach, describe, expect, it, vi } from "vitest";

/** Invites (spec 2026-12-07): a disputed SOJI Pro subscription payment runs the same void work on the MySQL and PostgreSQL paths. */
const h = vi.hoisted(() => ({
  postgres: false,
  work: vi.fn(async () => {}),
  appDisputeWork: vi.fn(),
  cvEvent: vi.fn(async () => ({})),
  cvRow: null as null | { id: string },
  record: vi.fn(),
  stripeEvent: vi.fn(async () => ({})),
}));
const event = { id: "evt_1", type: "charge.dispute.created", livemode: false, created: 1, data: { object: { object: "dispute", payment_intent: "pi_1" } } };
vi.mock("@/lib/cv/stripe", () => ({
  getStripe: () => ({ webhooks: { constructEvent: () => event }, checkout: { sessions: { list: async () => ({ data: [] }) } } }),
}));
vi.mock("@/lib/app/db", () => ({ usingAppPostgres: () => h.postgres, recordPostgresStripeEvent: h.record, stripeTransaction: () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: { cvReview: { findFirst: async () => h.cvRow }, cvEvent: { create: h.cvEvent }, stripeEvent: { create: h.stripeEvent, delete: async () => ({}) } } }));
vi.mock("@/lib/app/maintenance", () => ({ readMaintenance: async () => ({ on: false }) }));
vi.mock("@/lib/app/stripe-event-scope", () => ({ appRelated: async () => true }));
vi.mock("@/lib/app/founder-bonus", () => ({ appRefundWork: vi.fn(async () => null), appDisputeWork: h.appDisputeWork }));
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
  h.appDisputeWork.mockReset().mockResolvedValue(h.work);
  h.stripeEvent.mockClear();
  h.cvEvent.mockClear();
  h.cvRow = null;
});

describe("charge.dispute.created for a SOJI Pro subscription", () => {
  it("PostgreSQL: the invite void work runs inside recordPostgresStripeEvent, once", async () => {
    h.postgres = true;
    expect((await call()).status).toBe(200);
    expect(h.appDisputeWork).toHaveBeenCalledWith("pi_1", expect.anything(), new Date(1000));
    expect(h.record).toHaveBeenCalledWith(event, h.work);
    expect(h.work).toHaveBeenCalledTimes(1);
    expect(h.stripeEvent).not.toHaveBeenCalled();
  });
  it("PostgreSQL: a replayed event is answered as a duplicate", async () => {
    h.postgres = true;
    h.record.mockResolvedValue("duplicate");
    const res = await call();
    expect(await res.json()).toEqual({ ok: true, duplicate: true });
  });
  it("MySQL: the same work runs after the event is recorded", async () => {
    h.postgres = false;
    expect((await call()).status).toBe(200);
    expect(h.stripeEvent).toHaveBeenCalled();
    expect(h.appDisputeWork).toHaveBeenCalledWith("pi_1", expect.anything(), new Date(1000));
    expect(h.work).toHaveBeenCalledTimes(1);
  });
  it("a CV Review payment keeps its own dispute note and never reaches the invite work", async () => {
    h.postgres = false;
    h.cvRow = { id: "cv_1" };
    await call();
    expect(h.cvEvent).toHaveBeenCalled();
    expect(h.appDisputeWork).not.toHaveBeenCalled();
  });
});
