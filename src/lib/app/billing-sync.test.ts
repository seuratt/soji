import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const acc = { id: "acc1", email: "a@example.test", locale: "pt", plan: "TRIAL", stripeSubId: null as string | null, stripeCustomerId: "cus_1", trialUsedAt: new Date(), deletedAt: null };
const updates: Record<string, unknown>[] = [];
const events: { type: string }[] = [];
vi.mock("@/lib/prisma", () => {
  const billingState = { createMany: vi.fn(async () => ({ count: 1 })), findUnique: vi.fn(async () => ({ subscriptionSourceAt: null })), update: vi.fn(async () => ({})) };
  const client: Record<string, unknown> = {
    billingState,
    $queryRaw: vi.fn(async () => []),
    academyLearner: {
      findFirst: vi.fn(async ({ where }: { where: { stripeSubId?: string; stripeCustomerId?: string } }) => (where.stripeCustomerId === "cus_1" ? acc : null)),
      findUnique: vi.fn(async () => acc),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        updates.push(data);
        Object.assign(acc, data);
        return acc;
      }),
    },
    subEvent: { create: vi.fn(async ({ data }: { data: { type: string } }) => events.push(data)) },
  };
  client.$transaction = vi.fn(async (work: (tx: unknown) => unknown) => work(client));
  return { prisma: client };
});
vi.mock("@/lib/app/notifications", () => ({ notify: vi.fn(async () => undefined) }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: vi.fn(async () => ({ ok: true, provider: "test" })) }));
vi.mock("@/lib/cv/stripe", () => ({ getStripe: () => null, stripeTestMode: () => false }));

import { syncSubscription } from "./billing-sync";

const sub = (status: string, cancel = false, product = "prod_VcBFPioSlqq5eR") =>
  ({ id: "sub_1", status, cancel_at_period_end: cancel, customer: "cus_1", metadata: {}, items: { data: [{ current_period_end: 1_900_000_000, price: { product } }] } }) as never;

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv("APP_DB", "mysql");
  updates.length = 0;
  events.length = 0;
  acc.plan = "TRIAL";
});

describe("syncSubscription (APP-041)", () => {
  it("active subscription → ACTIVE, period end, SUBSCRIBED event", async () => {
    expect(await syncSubscription(sub("active"))).toBe(true);
    expect(acc.plan).toBe("ACTIVE");
    expect(updates[0]).toMatchObject({ plan: "ACTIVE", stripeSubId: "sub_1", currentPeriodEnd: new Date(1_900_000_000 * 1000), trialEndsAt: null });
    expect(events.map((e) => e.type)).toEqual(["SUBSCRIBED"]);
  });
  it("cancel at period end → CANCELED_UNTIL_END; deleted → FREE and the sub id is cleared", async () => {
    acc.plan = "ACTIVE";
    await syncSubscription(sub("active", true));
    expect(acc.plan).toBe("CANCELED_UNTIL_END");
    await syncSubscription(sub("canceled"));
    expect(acc.plan).toBe("FREE");
    expect(updates.at(-1)).toMatchObject({ stripeSubId: null });
    expect(events.map((e) => e.type)).toEqual(["CANCELED", "ENDED"]);
  });
  it("ignores subscriptions for other products", async () => {
    expect(await syncSubscription(sub("active", false, "prod_other"))).toBe(false);
    expect(updates).toHaveLength(0);
  });
  it("same state twice writes no new event (idempotent)", async () => {
    await syncSubscription(sub("active"));
    await syncSubscription(sub("active"));
    expect(events).toHaveLength(1);
  });
});
