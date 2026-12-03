import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-527 · delete / restore and mark-as-paid of finance entries against the local MySQL (never a remote database).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-finance.integration.test.ts
 * Uses a throwaway account id (entries reference the account by id only) and removes everything it created.
 */
const user = vi.hoisted(() => ({ id: "", timezone: "Europe/Lisbon", financeCurrency: "EUR" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/fx-rate", () => ({ rateOn: async (cur: string, base: string) => (cur === base ? 1 : 0.9) }));
vi.mock("@/lib/app/fx", async (orig) => ({ ...(await orig<typeof import("@/lib/app/fx")>()), getEcbHistory: async () => [] }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, requireFeature: async () => ({ account: { id: user.id, timezone: user.timezone, financeCurrency: user.financeCurrency } }) };
});

import { prisma } from "@/test-support/dual-db";
import { importEntries, markPaid, removeEntry, restoreEntry, undoMarkPaid } from "./app-finance";
import { accountToday } from "@/lib/app/date-guards";
import { addDays } from "@/lib/app/calendar";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-527 finance entries in local MySQL", () => {
  const account = `app527-${randomUUID().slice(0, 12)}`;
  const other = `app527-other-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
    // accountTransaction locks the account row: throwaway accounts, removed at the end.
    for (const id of [account, other]) await prisma.academyLearner.create({ data: { id, email: `${id}@example.test`, name: "APP-527 test" } });
  });
  afterAll(async () => {
    await prisma.finEntry.deleteMany({ where: { accountId: { in: [account, other] } } });
    await prisma.finStatement.deleteMany({ where: { accountId: { in: [account, other] } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: [account, other] } } });
  });

  const make = (o: Record<string, unknown> = {}) =>
    prisma.finEntry.create({
      data: {
        accountId: account,
        kind: "INCOME",
        date: new Date("2026-11-10T00:00:00Z"),
        platform: "QA Platform",
        amountCents: 10000,
        currency: "USD",
        fxRate: 0.9,
        baseCurrency: "EUR",
        amountBaseCents: 9000,
        hours: 4,
        status: "PAID",
        noteEnc: "sealed-note",
        ...o,
      },
    });

  it("remove then restore puts back the same id and fields (note still sealed)", async () => {
    const row = await make();
    const r = await removeEntry(row.id);
    expect(r.ok && r.undo).toBeTruthy();
    expect(await prisma.finEntry.findUnique({ where: { id: row.id } })).toBeNull();
    expect(await restoreEntry((r as { undo: string }).undo)).toEqual({ ok: true, id: row.id });
    const back = await prisma.finEntry.findUniqueOrThrow({ where: { id: row.id } });
    expect(back).toMatchObject({ kind: "INCOME", platform: "QA Platform", amountCents: 10000, currency: "USD", amountBaseCents: 9000, status: "PAID", noteEnc: "sealed-note" });
    expect(Number(back.hours)).toBe(4);
    expect(back.date.toISOString().slice(0, 10)).toBe("2026-11-10");
    expect(back.createdAt.getTime()).toBe(row.createdAt.getTime());
  });

  it("restore is refused when the id exists again, and for another account", async () => {
    const row = await make();
    const r = (await removeEntry(row.id)) as { ok: true; undo: string };
    expect(await restoreEntry(r.undo)).toEqual({ ok: true, id: row.id });
    expect(await restoreEntry(r.undo)).toEqual({ ok: false, error: "invalid" });
    const r2 = (await removeEntry(row.id)) as { ok: true; undo: string };
    user.id = other;
    expect(await restoreEntry(r2.undo)).toEqual({ ok: false, error: "invalid" });
    user.id = account;
    expect(await restoreEntry(r2.undo)).toEqual({ ok: true, id: row.id });
  });

  it("an entry inside a closed monthly check cannot be removed", async () => {
    const row = await make({ earningPeriod: "2026-11" });
    await prisma.finStatement.create({ data: { accountId: account, period: "2026-11", platform: "QA Platform", currency: "USD", expectedCents: 10000, closedAt: new Date() } });
    expect(await removeEntry(row.id)).toEqual({ ok: false, error: "closed" });
    expect(await prisma.finEntry.findUnique({ where: { id: row.id } })).not.toBeNull();
  });

  it("markPaid on a future pending entry dates it today (account zone) and undo puts the date and status back", async () => {
    const today = accountToday(user.timezone);
    const future = addDays(today, 20);
    const row = await make({ status: "PENDING", date: new Date(`${future}T00:00:00Z`), amountBaseCents: 9000 });
    const r = await markPaid(row.id);
    expect(r.ok && r.undo).toBeTruthy();
    const paid = await prisma.finEntry.findUniqueOrThrow({ where: { id: row.id } });
    expect(paid.status).toBe("PAID");
    expect(paid.date.toISOString().slice(0, 10)).toBe(today);
    expect(await undoMarkPaid((r as { undo: string }).undo)).toEqual({ ok: true, id: row.id });
    const back = await prisma.finEntry.findUniqueOrThrow({ where: { id: row.id } });
    expect(back.status).toBe("PENDING");
    expect(back.date.toISOString().slice(0, 10)).toBe(future);
    expect(back.amountBaseCents).toBe(9000);
  });

  it("markPaid on a past pending entry keeps its date; undo refused once it changed again", async () => {
    const row = await make({ status: "PENDING", date: new Date("2026-11-01T00:00:00Z") });
    const r = (await markPaid(row.id)) as { ok: true; undo: string };
    const paid = await prisma.finEntry.findUniqueOrThrow({ where: { id: row.id } });
    expect(paid.date.toISOString().slice(0, 10)).toBe("2026-11-01");
    await prisma.finEntry.update({ where: { id: row.id }, data: { date: new Date("2026-11-02T00:00:00Z") } });
    expect(await undoMarkPaid(r.undo)).toEqual({ ok: false, error: "invalid" });
  });

  it("restore is refused when the entry's monthly check was closed meanwhile (QA M3)", async () => {
    const row = await make({ earningPeriod: "2026-10", date: new Date("2026-10-10T00:00:00Z") });
    const r = (await removeEntry(row.id)) as { ok: true; undo: string };
    await prisma.finStatement.create({ data: { accountId: account, period: "2026-10", platform: "QA Platform", currency: "USD", expectedCents: 10000, closedAt: new Date() } });
    expect(await restoreEntry(r.undo)).toEqual({ ok: false, error: "closed" });
    expect(await prisma.finEntry.findUnique({ where: { id: row.id } })).toBeNull();
  });

  it("importEntries re-checks every row on the server: real days, date rules, positive amounts (QA I1–I3)", async () => {
    const today = accountToday(user.timezone);
    const ok = { kind: "INCOME" as const, currency: "EUR", platform: "QA Import", status: "PAID" as const };
    const r = await importEntries([
      { ...ok, date: addDays(today, -3), amount: 1500 },
      { ...ok, date: "2026-02-31", amount: 10 },
      { ...ok, date: "2099-01-01", amount: 10 },
      { ...ok, date: addDays(today, -2), amount: -25 },
    ]);
    expect(r).toMatchObject({ ok: true, count: 1, skipped: 3 });
    const saved = await prisma.finEntry.findMany({ where: { accountId: account, platform: "QA Import" } });
    expect(saved).toHaveLength(1);
    expect(saved[0]!.amountCents).toBe(150000);
  });
});
