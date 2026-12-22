import { beforeEach, describe, expect, it, vi } from "vitest";

// The payment funnel counters around startCheckout / buyPass: counted after the response, whatever the result.
const h = vi.hoisted(() => ({ record: vi.fn(async () => undefined), visible: true, pending: [] as Promise<unknown>[] }));
vi.mock("next/server", async (orig) => ({ ...(await orig<object>()), after: (fn: () => Promise<unknown>) => void h.pending.push(fn()) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/app/gate", () => ({ appVisible: async () => h.visible }));
vi.mock("@/lib/app/pro-funnel", () => ({ recordProEvent: h.record }));
vi.mock("@/lib/app/entitlements-server", () => ({ currentAccess: async () => ({ account: { id: "a", locale: "pt" }, ent: { plan: "FREE" } }) }));
vi.mock("@/lib/pro/onda-b-server", () => ({ ondaBFor: async () => ({ on: true, settings: { billingEnabled: true } }), trialOfferedFor: async () => false }));
vi.mock("@/lib/app/stripe-app", () => ({
  billingReady: async () => ({ ready: false, prices: {} }),
  getPassPrice: async () => ({ id: "price_pass" }),
  getAppStripe: () => ({ checkout: { sessions: { create: async () => ({ url: "https://pay.example/1" }) } } }),
}));
vi.mock("@/lib/pro/account-price", () => ({ priceForAccount: async () => ({ price: {}, ondaB: true }) }));
vi.mock("@/lib/pro/waitlist", () => ({ groupPriceFor: vi.fn() }));
vi.mock("@/lib/app/checkout-reconcile", () => ({ reconcileCheckout: vi.fn() }));

import { buyPass, startCheckout } from "./app-billing";

const counted = async () => {
  await Promise.all(h.pending);
  return h.record.mock.calls.map((c) => (c as unknown[]).join(":")).sort();
};

beforeEach(() => {
  h.record.mockClear();
  h.pending.length = 0;
});

describe("payment funnel counters", () => {
  it("counts the click and the opened payment page of the pass", async () => {
    expect(await buyPass()).toEqual({ ok: true, url: "https://pay.example/1" });
    expect(await counted()).toEqual(["checkout-click-pass:pt", "checkout-open-pass:pt"]);
  });
  it("counts the click and the failure when payments are not ready", async () => {
    expect(await startCheckout("month")).toEqual({ ok: false, error: "closed" });
    expect(await counted()).toEqual(["checkout-click-month:pt", "checkout-fail-month:pt"]);
  });
  it("counts nothing for an unknown plan", async () => {
    expect((await startCheckout("week" as never)).ok).toBe(false);
    expect(await counted()).toEqual([]);
  });
});
