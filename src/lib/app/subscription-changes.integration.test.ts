import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MailMessage } from "@/lib/mail/transactional";
import { prisma } from "@/lib/prisma";

/**
 * APP-147 · subscription changes on both backends with a fake Stripe that honours idempotency keys and can lose an answer
 * after applying it. The sandbox run (scripts/stripe-sandbox-validate.ts) repeats the main flows against real test Stripe.
 */
let operator: { id: string; email: string } | null = null;
vi.mock("@/auth", () => ({ auth: vi.fn(async () => operator ? { user: operator } : null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/mail/transactional", () => ({
  providerFromEnv: () => "dev",
  sendTransactional: vi.fn(async (_m: MailMessage) => ({ ok: true, provider: "dev", id: "local" })),
}));

const T = Math.floor(Date.now() / 1000);
const price = (id: string, amount: number, interval: "month" | "year") =>
  ({ id, unit_amount: amount, currency: "eur", created: 1, product: "prod_test", recurring: { interval, interval_count: 1 } });
const PRICES = [price("p19m", 1900, "month"), price("p19y", 19000, "year"), price("p29m", 2900, "month"), price("p29y", 29000, "year"), price("p9m", 900, "month"), price("p9y", 9000, "year")];

class FakeStripe {
  subs = new Map<string, Stripe.Subscription>();
  cache = new Map<string, unknown>();
  applied = 0;
  loseNextAnswer = false;
  private once<T>(key: string | undefined, run: () => T): T {
    if (key && this.cache.has(key)) return this.cache.get(key) as T;
    const result = run();
    if (key) this.cache.set(key, result);
    if (this.loseNextAnswer) { this.loseNextAnswer = false; throw Object.assign(new Error("socket hang up"), { type: "StripeConnectionError" }); }
    return result;
  }
  sub(accountId: string, priceId: string, extra: Partial<Stripe.Subscription> = {}) {
    const p = PRICES.find((x) => x.id === priceId)!;
    const s = {
      id: `sub_${accountId.slice(-8)}_${randomUUID().slice(0, 4)}`, object: "subscription", status: "active", cancel_at_period_end: false, canceled_at: null,
      customer: `cus_${accountId.slice(-8)}`, schedule: null, pending_update: null, latest_invoice: null,
      metadata: { kind: "app", accountId, founderSeatId: "seat-1", group: "1" },
      items: { data: [{ id: "si_1", price: p, current_period_start: T, current_period_end: T + (p.recurring.interval === "year" ? 365 : 30) * 86_400 }] },
      ...extra,
    } as unknown as Stripe.Subscription;
    this.subs.set(s.id, s);
    return s;
  }
  subscriptions = {
    retrieve: async (id: string) => structuredClone(this.subs.get(id)!),
    update: async (id: string, params: Stripe.SubscriptionUpdateParams, opts?: { idempotencyKey?: string }) => this.once(opts?.idempotencyKey, () => {
      const s = this.subs.get(id)!;
      this.applied++;
      if (params.items) s.items.data[0]!.price = PRICES.find((x) => x.id === params.items![0]!.price) as never;
      if (params.cancel_at_period_end !== undefined) s.cancel_at_period_end = params.cancel_at_period_end;
      s.latest_invoice = "in_proration" as never;
      return structuredClone(s);
    }),
  };
  subscriptionSchedules = {
    create: async (params: { from_subscription: string }, opts?: { idempotencyKey?: string }) => this.once(opts?.idempotencyKey, () => {
      this.applied++;
      const s = this.subs.get(params.from_subscription)!;
      (s as { schedule: string | null }).schedule = `sub_sched_${s.id}`;
      return { id: `sub_sched_${s.id}`, phases: [{ start_date: T, end_date: s.items.data[0]!.current_period_end }] };
    }),
    update: async (id: string, _p: unknown, opts?: { idempotencyKey?: string }) => this.once(opts?.idempotencyKey, () => ({ id })),
  };
  invoices = {
    createPreview: async (p: { subscription: string; subscription_details: { items: { price: string }[] } }) => {
      const from = this.subs.get(p.subscription)!.items.data[0]!.price.unit_amount!;
      const to = PRICES.find((x) => x.id === p.subscription_details.items[0]!.price)!.unit_amount;
      return { amount_due: to - from, currency: "eur" };
    },
  };
  prices = { list: async () => ({ data: PRICES }) };
}

const postgres = process.env.APP_DB === "supabase";

describe.skipIf(process.env.SOJI_APP147_TEST !== "1")(`APP-147 subscription changes (${postgres ? "PostgreSQL" : "MySQL"})`, () => {
  const run = randomUUID().slice(0, 8);
  let m: { db: typeof import("./db"); chg: typeof import("./subscription-changes") };
  const users: Record<string, { id: string; email: string }> = {};
  let stripe: FakeStripe;
  const db = () => m.db.appDb();
  const account = async (name: string, sub?: (id: string) => Stripe.Subscription) => {
    const a = await db().academyLearner.create({ data: { email: `app147-${name}-${run}@example.test`, name, src: "app", emailVerifiedAt: new Date() }, select: { id: true } });
    if (!sub) return { id: a.id, sub: null };
    const s = sub(a.id);
    await db().academyLearner.update({ where: { id: a.id }, data: { stripeSubId: s.id, stripeCustomerId: String(s.customer), plan: "ACTIVE", currentPeriodEnd: new Date((T + 30 * 86_400) * 1000) } });
    return { id: a.id, sub: s };
  };
  const apply = (accountId: string, kind: string, p: { fingerprint: string; prorationDate: number }) =>
    m.chg.applySubscriptionChange({ accountId, kind, reason: "Customer asked by e-mail", ticket: "SA-147", fingerprint: p.fingerprint, prorationDate: p.prorationDate }, stripe as never);
  const preview = async (accountId: string, kind: (typeof import("./subscription-changes"))["CHANGE_KINDS"][number]) => {
    const p = await m.chg.previewSubscriptionChange(accountId, kind, stripe as never);
    if (!p.ok) throw new Error(`preview refused: ${p.refusal}`);
    return p;
  };
  const plan = async (id: string) => (await db().academyLearner.findUniqueOrThrow({ where: { id } })).plan;

  beforeAll(async () => {
    const my = new URL(process.env.DATABASE_URL ?? "");
    if (!["127.0.0.1", "localhost"].includes(my.hostname)) throw new Error("Local MySQL only");
    if (postgres) {
      const pg = new URL(process.env.SUPABASE_DB_URL ?? "");
      if (pg.hostname !== "127.0.0.1" || pg.port !== "55479") throw new Error("Use the local Supabase stack only");
      vi.stubEnv("APP_DB", "supabase");
    } else if (my.pathname !== "/soji_app147_test" || process.env.APP_DB !== "mysql") {
      throw new Error("Use the isolated soji_app147_test database in MySQL mode");
    }
    vi.stubEnv("STRIPE_APP_PRODUCT", "prod_test");
    m = { db: await import("./db"), chg: await import("./subscription-changes") };
    if (m.db.usingAppPostgres() !== postgres) throw new Error("Backend switch did not select the expected database");
    for (const [name, caps] of [["billing", ["billing:write", "billing:read"]], ["support", ["support:operate", "billing:read"]]] as const) {
      users[name] = await prisma.user.create({ data: { email: `${name}-${run}@example.test`, password: "x", appAdminCapabilities: [...caps] }, select: { id: true, email: true } });
    }
  });

  beforeEach(() => { stripe = new FakeStripe(); operator = users.billing; });

  afterAll(async () => {
    if (!m) return;
    const ids = (await db().academyLearner.findMany({ where: { email: { contains: run } }, select: { id: true } })).map((a) => a.id);
    await db().subscriptionChange.deleteMany({ where: { accountId: { in: ids } } });
    await db().billingState.deleteMany({ where: { accountId: { in: ids } } });
    await db().subEvent.deleteMany({ where: { accountId: { in: ids } } });
    await db().appNotification.deleteMany({ where: { accountId: { in: ids } } });
    await db().academyLearner.deleteMany({ where: { id: { in: ids } } });
    await prisma.adminAccessLog.deleteMany({ where: { adminId: { in: Object.values(users).map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { contains: run } } });
    vi.unstubAllEnvs();
  });

  it("only billing operators preview or change; offered PRO without Stripe has nothing to change", async () => {
    const a = await account("caps", (id) => stripe.sub(id, "p19m"));
    operator = users.support;
    await expect(m.chg.previewSubscriptionChange(a.id, "TO_YEARLY", stripe as never)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(apply(a.id, "TO_YEARLY", { fingerprint: "x|y|z|w|v", prorationDate: T })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    operator = users.billing;
    const offered = await account("offered");
    expect(await m.chg.previewSubscriptionChange(offered.id, "TO_YEARLY", stripe as never)).toMatchObject({ ok: false, refusal: "no_subscription" });
    expect(stripe.applied).toBe(0);
  });

  it("monthly founder to yearly now: same group price, Stripe's prorated amount, applied once even on double submit", async () => {
    const a = await account("yearly", (id) => stripe.sub(id, "p19m"));
    const p = await preview(a.id, "TO_YEARLY");
    expect(p).toMatchObject({ fromAmount: 1900, toAmount: 19000, amountDueCents: 17100 });
    expect(await Promise.all([apply(a.id, "TO_YEARLY", p), apply(a.id, "TO_YEARLY", p)])).toEqual(["confirmed", "confirmed"]);
    expect(stripe.applied).toBe(1);
    expect(stripe.subs.get(a.sub!.id)!.items.data[0]!.price.id).toBe("p19y");
    expect(stripe.subs.get(a.sub!.id)!.metadata.founderSeatId).toBe("seat-1");
    expect(await db().billingState.findUnique({ where: { accountId: a.id } })).toMatchObject({ cadence: "YEARLY", amountCents: 19000 });
    expect(await db().subscriptionChange.findMany({ where: { accountId: a.id } })).toEqual([expect.objectContaining({ state: "CONFIRMED", kind: "TO_YEARLY", operatorEmail: users.billing.email, ticketRef: "SA-147" })]);
    expect(await m.chg.changeAudited(a.id, "TO_YEARLY")).toBe(1);
  });

  it("a lost Stripe answer stays unknown and the retry uses the same key: still one financial operation", async () => {
    const a = await account("lost", (id) => stripe.sub(id, "p9m")); // regional founder price
    const p = await preview(a.id, "TO_YEARLY");
    expect(p).toMatchObject({ fromAmount: 900, toAmount: 9000 });
    stripe.loseNextAnswer = true;
    expect(await apply(a.id, "TO_YEARLY", p)).toBe("unknown");
    expect((await db().subscriptionChange.findFirstOrThrow({ where: { accountId: a.id } })).state).toBe("PENDING");
    expect(await apply(a.id, "TO_YEARLY", p)).toBe("confirmed");
    expect(stripe.applied).toBe(1);
  });

  it("a portal change after the preview makes the request stale and resyncs instead of acting", async () => {
    const a = await account("stale", (id) => stripe.sub(id, "p29m"));
    const p = await preview(a.id, "TO_YEARLY");
    stripe.subs.get(a.sub!.id)!.cancel_at_period_end = true; // the customer cancelled in the portal meanwhile
    expect(await apply(a.id, "TO_YEARLY", p)).toBe("stale");
    expect(stripe.applied).toBe(0);
    expect(await plan(a.id)).toBe("CANCELED_UNTIL_END");
    expect((await db().subscriptionChange.findFirstOrThrow({ where: { accountId: a.id } })).state).toBe("STALE");
  });

  it("cancels at period end, can undo it, and moves yearly to monthly only at the end of the paid year", async () => {
    const a = await account("cancel", (id) => stripe.sub(id, "p19m"));
    expect(await apply(a.id, "CANCEL_AT_END", await preview(a.id, "CANCEL_AT_END"))).toBe("confirmed");
    expect(await plan(a.id)).toBe("CANCELED_UNTIL_END");
    expect((await m.chg.previewSubscriptionChange(a.id, "TO_YEARLY", stripe as never))).toMatchObject({ ok: false, refusal: "cancel_pending" });
    expect(await apply(a.id, "UNDO_CANCEL", await preview(a.id, "UNDO_CANCEL"))).toBe("confirmed");
    expect(await plan(a.id)).toBe("ACTIVE");

    const y = await account("tomonthly", (id) => stripe.sub(id, "p19y"));
    const p = await preview(y.id, "TO_MONTHLY");
    expect(p).toMatchObject({ fromAmount: 19000, toAmount: 1900, amountDueCents: null });
    expect(new Date(p.effectiveAt!).getTime()).toBe((T + 365 * 86_400) * 1000);
    expect(await apply(y.id, "TO_MONTHLY", p)).toBe("confirmed");
    expect(await db().subscriptionChange.findFirst({ where: { accountId: y.id } })).toMatchObject({ state: "CONFIRMED", stripeRef: `sub_sched_${y.sub!.id}` });
    expect(stripe.subs.get(y.sub!.id)!.items.data[0]!.price.id).toBe("p19y"); // still yearly until the end
    expect((await m.chg.previewSubscriptionChange(y.id, "CANCEL_AT_END", stripe as never))).toMatchObject({ ok: false, refusal: "pending_change" });
  });
});
