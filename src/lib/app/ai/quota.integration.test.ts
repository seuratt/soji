import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Pro AI credits by billing period (Pedro, 2026-12-15) through `aiCreditState` against the LOCAL test databases only:
 * monthly 40, every 3 months 50 a month, yearly 60 a month, read from the stored subscription (BillingState). Offered Pro
 * without a subscription stays at 40; a cancelled subscription no longer counts.
 * Run (Postgres): SOJI_TEST_APP_DB=supabase SOJI_APPS_MYSQL_TEST=1 APP_DB=supabase SUPABASE_DB_URL=<local> DATABASE_URL=<local mysql> npx vitest run src/lib/app/ai/quota.integration.test.ts
 */
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { assertLocalTestBackends, prisma, testAppDb } from "@/test-support/dual-db";
import { aiCreditState } from "./quota";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";
const DAY = 86_400_000;

describe.skipIf(!run)("Pro AI credits by billing period (local DB)", () => {
  const ids: string[] = [];
  const now = new Date();
  const ent = { paid: true, trialLimited: false, freePrep: false, readOnly: false, granted: false };

  const mk = async (tag: string, sub: { cadence: string | null; days: number; status?: string } | null) => {
    const a = await prisma.academyLearner.create({ data: { email: `credits-${tag}-${randomUUID().slice(0, 6)}@example.test`, name: "Ana" } });
    ids.push(a.id);
    if (sub) {
      const periodStart = new Date(now.getTime() - 5 * DAY);
      await prisma.billingState.create({
        data: { accountId: a.id, subscriptionId: `sub_${a.id}`, status: sub.status ?? "active", cadence: sub.cadence, periodStart, periodEnd: new Date(periodStart.getTime() + sub.days * DAY) },
      });
    }
    return a.id;
  };

  beforeAll(() => {
    vi.stubEnv("APP_DB", testAppDb());
    assertLocalTestBackends();
  });
  afterAll(async () => {
    if (!run) return;
    await prisma.jobPrep.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.billingState.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
    vi.unstubAllEnvs();
  });

  it("monthly 40, quarter (cadence OTHER, ~90 days) 50, yearly 60; offered Pro 40", async () => {
    const opts = { rewardOn: false };
    const month = await mk("m", { cadence: "MONTHLY", days: 31 });
    const quarter = await mk("q", { cadence: "OTHER", days: 90 });
    const year = await mk("y", { cadence: "YEARLY", days: 365 });
    const offered = await mk("o", null);
    expect(await aiCreditState(month, ent, now, undefined, opts)).toMatchObject({ plan: "pro", period: "month", limit: 40, left: 40, proPeriod: "month" });
    expect(await aiCreditState(quarter, ent, now, undefined, opts)).toMatchObject({ plan: "pro", limit: 50, left: 50, proPeriod: "quarter" });
    expect(await aiCreditState(year, ent, now, undefined, opts)).toMatchObject({ plan: "pro", limit: 60, left: 60, proPeriod: "year" });
    expect(await aiCreditState(offered, { ...ent, granted: true }, now, undefined, opts)).toMatchObject({ plan: "pro", limit: 40, proPeriod: "month" });
  });

  it("spending counts against the period's allowance (yearly: 14 full preparations = 42 of 60)", async () => {
    const year = await mk("y2", { cadence: "YEARLY", days: 365 });
    for (let k = 0; k < 14; k++) await prisma.jobPrep.create({ data: { accountId: year, jobRef: `j${k}`, jobTitle: "R", company: "X", versionId: "v", status: "READY", weekOf: new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`) } });
    expect(await aiCreditState(year, ent, now, undefined, { rewardOn: false })).toMatchObject({ limit: 60, used: 42, left: 18 });
  });

  it("a cancelled subscription is not live: no billing period, back to the default 40", async () => {
    const gone = await mk("c", { cadence: "YEARLY", days: 365, status: "canceled" });
    expect(await aiCreditState(gone, ent, now, undefined, { rewardOn: false })).toMatchObject({ limit: 40, proPeriod: "month" });
  });
});
