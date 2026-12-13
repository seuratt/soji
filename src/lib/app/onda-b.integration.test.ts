import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Onda B (2026-12-13) against a local database only (MySQL, or the local Supabase with SOJI_TEST_APP_DB=supabase):
 * - the weekly job-detail limit of the free plan: reopening a job is free, the limit refuses without recording;
 * - the 7-day pass: idempotent per Checkout session, stacks on a running pass, refused while a subscription runs.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/lib/app/onda-b.integration.test.ts
 */
import { assertLocalTestBackends, ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { detailUsage, openJobDetail } from "./job-details-week";
import { grantPass, refundPass } from "./pro-grant";
import { recordPostgresStripeEvent } from "./db";
import { sdb } from "@/lib/supabase-db";
import { testAppDb } from "@/test-support/dual-db";

const on = process.env.SOJI_APPS_MYSQL_TEST === "1";
const d = on ? describe : describe.skip;
const ids: string[] = [];
const newAccount = async () => {
  const id = `ondab-${randomUUID().slice(0, 12)}`;
  ids.push(id);
  await ensureTestAccounts(id);
  if (!(await prisma.academyLearner.findUnique({ where: { id } }))) await prisma.academyLearner.create({ data: { id, email: `${id}@example.test`, name: "Test" } });
  return id;
};

d("Onda B · weekly job details and the 7-day pass", () => {
  beforeAll(() => assertLocalTestBackends());
  afterAll(async () => {
    await prisma.jobDetailView.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proGrant.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  });

  it("counts distinct jobs a week; reopening is free; the limit records nothing", async () => {
    const acc = await newAccount();
    const now = new Date("2026-12-16T10:00:00Z");
    expect(await openJobDetail(acc, "job-a", 2, now)).toMatchObject({ allowed: true, used: 1, left: 1 });
    expect(await openJobDetail(acc, "job-a", 2, now)).toMatchObject({ allowed: true, used: 1 });
    expect(await openJobDetail(acc, "job-b", 2, now)).toMatchObject({ allowed: true, used: 2, left: 0 });
    expect(await openJobDetail(acc, "job-c", 2, now)).toMatchObject({ allowed: false, used: 2 });
    expect(await openJobDetail(acc, "job-b", 2, now)).toMatchObject({ allowed: true });
    expect(await prisma.jobDetailView.count({ where: { accountId: acc } })).toBe(2);
    // Next Monday (Lisbon) starts again.
    expect(await detailUsage(acc, 2, new Date("2026-12-21T10:00:00Z"))).toMatchObject({ allowed: true, used: 0, left: 2 });
  });

  it("two opens of the same job at once keep one row", async () => {
    const acc = await newAccount();
    const now = new Date("2026-12-16T10:00:00Z");
    await Promise.all([openJobDetail(acc, "job-x", 15, now), openJobDetail(acc, "job-x", 15, now)]);
    expect(await prisma.jobDetailView.count({ where: { accountId: acc } })).toBe(1);
  });

  it("the pass: 7 days, once per session, stacks, not over a subscription", async () => {
    const acc = await newAccount();
    const now = new Date("2026-12-16T10:00:00Z");
    expect(await grantPass(acc, "cs_test_1", 7, now)).toBe("granted");
    expect(await grantPass(acc, "cs_test_1", 7, now)).toBe("already");
    const a = await prisma.academyLearner.findUnique({ where: { id: acc } });
    expect(a?.proGrantEndsAt?.toISOString()).toBe("2026-12-23T10:00:00.000Z");
    expect(await grantPass(acc, "cs_test_2", 7, now)).toBe("granted");
    const b = await prisma.academyLearner.findUnique({ where: { id: acc } });
    expect(b?.proGrantEndsAt?.toISOString()).toBe("2026-12-30T10:00:00.000Z");
    await prisma.academyLearner.update({ where: { id: acc }, data: { plan: "ACTIVE", currentPeriodEnd: new Date("2027-01-16T10:00:00Z") } });
    expect(await grantPass(acc, "cs_test_3", 7, now)).toBe("subscription");
  });

  it("the refund takes the pass days back and moves a stacked pass back", async () => {
    const acc = await newAccount();
    const now = new Date("2026-12-16T10:00:00Z");
    const s1 = `cs_r1_${acc}`, s2 = `cs_r2_${acc}`;
    await grantPass(acc, s1, 7, now);
    await grantPass(acc, s2, 7, now);
    expect(await refundPass(s1, new Date("2026-12-18T10:00:00Z"))).toBe("revoked");
    expect(await refundPass(s1, new Date("2026-12-18T10:00:00Z"))).toBe("already");
    const a = await prisma.academyLearner.findUnique({ where: { id: acc } });
    // 5 unused days of the first pass come off the second one: 30/12 → 25/12.
    expect(a?.proGrantEndsAt?.toISOString()).toBe("2026-12-25T10:00:00.000Z");
    expect(await refundPass("cs_unknown", now)).toBe("none");
  });

  it("inside the Stripe webhook transaction (Postgres) the pass is granted in that same transaction", async () => {
    if (testAppDb() !== "supabase") return;
    const acc = await newAccount();
    const now = new Date("2026-12-16T10:00:00Z");
    const evt = { id: `evt_${acc}`, type: "checkout.session.completed" };
    let r = "";
    expect(await recordPostgresStripeEvent(evt, async () => { r = await grantPass(acc, `cs_w_${acc}`, 7, now); })).toBe("applied");
    expect(r).toBe("granted");
    expect(await recordPostgresStripeEvent(evt, async () => { r = "again"; })).toBe("duplicate");
    const a = await prisma.academyLearner.findUnique({ where: { id: acc } });
    expect(a?.proGrantEndsAt?.toISOString()).toBe("2026-12-23T10:00:00.000Z");
    await sdb().stripeEventApp.deleteMany({ where: { id: evt.id } }).catch(() => undefined);
  });
});
