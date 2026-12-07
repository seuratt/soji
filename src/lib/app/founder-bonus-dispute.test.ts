import { beforeEach, describe, expect, it, vi } from "vitest";

/** QA L5 (round 3): a dispute only reaches Stripe when an invited friend's first invoice could still be voided. */
const h = vi.hoisted(() => ({ rows: [] as { invoiceRef: string }[], where: null as unknown }));
vi.mock("@/lib/app/db", () => ({ appDb: () => ({ proReferral: { findMany: async (q: { where: unknown }) => ((h.where = q.where), h.rows) } }) }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/app/billing-sync", () => ({ isAppSubscription: () => true, syncSubscription: vi.fn() }));
vi.mock("@/lib/app/invites/service", () => ({ inviteInvoiceReversed: vi.fn(async () => "void") }));
import { appDisputeWork } from "./founder-bonus";

const failing = () => {
  const boom = vi.fn(async () => { throw new Error("Stripe is down"); });
  return { stripe: { invoicePayments: { list: boom }, invoices: { retrieve: boom }, subscriptions: { retrieve: boom } } as never, boom };
};
const working = (invoice: string) => ({
  invoicePayments: { list: async () => ({ data: [{ invoice: { id: invoice, parent: { subscription_details: { subscription: { id: "sub_1", metadata: { kind: "app" } } } } } }] }) },
  invoices: { retrieve: vi.fn() },
  subscriptions: { retrieve: vi.fn() },
}) as never;
const NOW = new Date("2026-12-20T12:00:00Z");

beforeEach(() => { h.rows = []; });

describe("appDisputeWork gate", () => {
  it("no invite that could still be voided: no Stripe call at all, so a Stripe error can't become a 500", async () => {
    const { stripe, boom } = failing();
    expect(await appDisputeWork("pi_x", stripe, NOW)).toBeNull();
    expect(boom).not.toHaveBeenCalled();
    // The window is the 14 days before the dispute.
    expect(JSON.stringify(h.where)).toContain(new Date(NOW.getTime() - 14 * 86_400_000).toISOString());
  });
  it("with a relevant invite, a Stripe error is still thrown (500 → Stripe retries)", async () => {
    h.rows = [{ invoiceRef: "in_friend" }];
    await expect(appDisputeWork("pi_x", failing().stripe, NOW)).rejects.toThrow("Stripe is down");
  });
  it("a disputed payment of another invoice: no work; the friend's invoice: work", async () => {
    h.rows = [{ invoiceRef: "in_friend" }];
    expect(await appDisputeWork("pi_x", working("in_other"), NOW)).toBeNull();
    expect(await appDisputeWork("pi_x", working("in_friend"), NOW)).toBeTypeOf("function");
  });
});
