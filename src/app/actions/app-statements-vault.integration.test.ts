import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-532 B QA · pasted sheets (date rules, frozen FX) and tax-set undo, against the local MySQL (never a remote database).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-statements-vault.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "", timezone: "Europe/Lisbon", financeCurrency: "EUR" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/fx-rate", () => ({ rateOn: async (cur: string, base: string) => (cur === base ? 1 : 0.9) }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, requireFeature: async () => ({ account: { id: user.id, timezone: user.timezone, financeCurrency: user.financeCurrency } }) };
});

import { prisma } from "@/test-support/dual-db";
import { confirmPaste } from "./app-statements";
import { activateTaxProfile, deleteTaxProfile, restoreTaxProfile, saveTaxProfile } from "./app-vault";
import { accountToday } from "@/lib/app/date-guards";
import { addDays } from "@/lib/app/calendar";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-532 B paste and vault in local MySQL", () => {
  const account = `app532b-${randomUUID().slice(0, 12)}`;

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
    await prisma.academyLearner.create({ data: { id: account, email: `${account}@example.test`, name: "APP-532 B test" } });
  });
  afterAll(async () => {
    await prisma.finEntry.deleteMany({ where: { accountId: account } });
    await prisma.proSession.deleteMany({ where: { accountId: account } });
    await prisma.taxProfile.deleteMany({ where: { accountId: account } });
    await prisma.academyLearner.deleteMany({ where: { id: account } });
  });

  it("skips rows that break the date rules and freezes the FX of each payment's day", async () => {
    const today = accountToday(user.timezone);
    const r = await confirmPaste([
      { date: today, platform: "QA Paste", currency: "USD", kind: "payment", value: "100" },
      { date: addDays(today, 3), platform: "QA Paste", currency: "USD", kind: "payment", value: "50" },
      { date: addDays(today, 2), platform: "QA Paste", currency: "EUR", kind: "execution", value: "2" },
      { date: today, platform: "QA Paste", currency: "EUR", kind: "execution", value: "1,5" },
      { date: addDays(today, -4000), platform: "QA Paste", currency: "EUR", kind: "execution", value: "1" },
    ]);
    expect(r).toEqual({ inserted: 2, skipped: 3 });
    const pay = await prisma.finEntry.findFirstOrThrow({ where: { accountId: account, platform: "QA Paste" } });
    expect(Number(pay.fxRate)).toBe(0.9);
    expect(pay.amountBaseCents).toBe(9000);
    expect(await prisma.proSession.count({ where: { accountId: account, platform: "QA Paste" } })).toBe(1);
  });

  it("refuses a set over 100 % with the path, and restores a deleted set from its token", async () => {
    const bad = await saveTaxProfile(null, { name: "QA over", country: "PT", lines: [{ name: "A", percent: 60 }, { name: "B", percent: 45 }] });
    expect(bad.ok).toBe(false);
    expect(bad.fields).toEqual([["total"]]);
    expect((await saveTaxProfile(null, { name: "QA one", country: "PT", lines: [{ name: "A", percent: 30 }] })).ok).toBe(true);
    expect((await saveTaxProfile(null, { name: "QA two", country: "PT", lines: [{ name: "B", percent: 20 }] })).ok).toBe(true);
    const [one, two] = await prisma.taxProfile.findMany({ where: { accountId: account }, orderBy: { createdAt: "asc" } });
    expect(one!.active).toBe(true);
    // Delete the active one → "two" becomes active automatically → undo puts "one" back active.
    const del = await deleteTaxProfile(one!.id);
    expect(del.token).toBeTruthy();
    expect(await restoreTaxProfile("forged.token")).toEqual({ ok: false });
    const back = await restoreTaxProfile(del.token!);
    expect(back.ok).toBe(true);
    expect(back.inactive).toBe(false);
    expect((await prisma.taxProfile.findUniqueOrThrow({ where: { id: one!.id } })).active).toBe(true);
    // Replay of the same token: the id exists again → refused.
    expect((await restoreTaxProfile(del.token!)).ok).toBe(false);
    // Delete again, then choose "two" by hand meanwhile → undo restores "one" as inactive.
    const del2 = await deleteTaxProfile(one!.id);
    await prisma.taxProfile.update({ where: { id: two!.id }, data: { active: false } });
    await activateTaxProfile(two!.id);
    const third = await saveTaxProfile(null, { name: "QA three", country: "PT", lines: [{ name: "C", percent: 10 }] });
    expect(third.ok).toBe(true);
    const threeRow = await prisma.taxProfile.findFirstOrThrow({ where: { accountId: account, name: "QA three" } });
    await activateTaxProfile(threeRow.id);
    const back2 = await restoreTaxProfile(del2.token!);
    expect(back2).toMatchObject({ ok: true, inactive: true });
    expect((await prisma.taxProfile.findUniqueOrThrow({ where: { id: one!.id } })).active).toBe(false);
  });
});
