import { afterEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { emailHash, invoicePaymentSignals, signalHash } from "./service";

/** Invites QA round 2: F4 (no signing secret → no throw, no values in logs) and F1 (an already disputed charge). Fixtures only. */
const stripeWith = (charge: Partial<Stripe.Charge>) => ({
  invoicePayments: { list: vi.fn(async () => ({ data: [{ status: "paid", payment: { type: "payment_intent", payment_intent: "pi_fixture" } }] })) },
  paymentIntents: { retrieve: vi.fn(async () => ({ id: "pi_fixture", payment_method: { card: { fingerprint: "fp_fixture_secret" } }, latest_charge: { id: "ch_1", amount_refunded: 0, disputed: false, ...charge } })) },
  paymentMethods: { retrieve: vi.fn() },
  charges: { retrieve: vi.fn() },
}) as never;
const inv = { id: "in_fixture", customer: "cus_fixture_secret" } as unknown as Stripe.Invoice;

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("invite payment signals", () => {
  it("F4: without a signing secret nothing throws; signals are skipped and the warning carries no values", async () => {
    for (const k of ["AUTH_SECRET", "NEXTAUTH_SECRET", "CRON_SECRET"]) vi.stubEnv(k, "");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(signalHash("ip", "10.0.0.1")).toBeNull();
    expect(emailHash("a+b@gmail.com")).toBeNull();
    await expect(invoicePaymentSignals(inv, stripeWith({}))).resolves.toEqual({ card: null, customer: null, reversed: null });
    const logged = JSON.stringify(warn.mock.calls);
    for (const v of ["fp_fixture_secret", "cus_fixture_secret", "10.0.0.1", "gmail"]) expect(logged).not.toContain(v);
  });
  it("with a secret: hashed card and customer; F1: an already disputed or refunded charge is flagged", async () => {
    vi.stubEnv("AUTH_SECRET", "unit-test-only");
    const ok = await invoicePaymentSignals(inv, stripeWith({}));
    expect(ok.card).toMatch(/^[0-9a-f]{64}$/);
    expect(ok.customer).toMatch(/^[0-9a-f]{64}$/);
    expect(ok.reversed).toBeNull();
    expect((await invoicePaymentSignals(inv, stripeWith({ disputed: true }))).reversed).toBe("disputed");
    expect((await invoicePaymentSignals(inv, stripeWith({ amount_refunded: 500 }))).reversed).toBe("refunded");
  });
  it("F6: each read is capped with a short timeout; a Stripe failure only drops the signals", async () => {
    vi.stubEnv("AUTH_SECRET", "unit-test-only");
    const s = stripeWith({}) as unknown as { invoicePayments: { list: ReturnType<typeof vi.fn> } };
    await invoicePaymentSignals(inv, s as never);
    expect(s.invoicePayments.list.mock.calls[0][1]).toEqual({ timeout: 4000 });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const down = { ...(stripeWith({}) as object), invoicePayments: { list: vi.fn(async () => { throw new Error("timeout"); }) } } as never;
    const r = await invoicePaymentSignals(inv, down);
    expect(r.card).toBeNull();
    expect(r.customer).toMatch(/^[0-9a-f]{64}$/);
  });
});
