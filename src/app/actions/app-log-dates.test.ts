import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * APP-513 QA F1: the write actions used by Registar refuse impossible dates on the server, whatever the client sends.
 * Earnings and hours: never after today in the account's time zone (nor more than 10 years back). One-off reminders:
 * never before today. "Today" is 26/11/2026 in Lisbon here; Pacific/Kiritimati (UTC+14) is already on the 27th.
 */
const account = { id: "acc1", timezone: "Europe/Lisbon", financeCurrency: "EUR" };
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, requireFeature: vi.fn(async () => ({ account, ent: { paid: true } })) };
});
const created = { entry: 0, session: 0, reminder: 0, updated: 0 };
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    finEntry: {
      create: vi.fn(async () => (created.entry++, { id: "e1" })),
      findFirst: vi.fn(async () => ({ id: "e1", accountId: "acc1", baseCurrency: "EUR", workId: null, earningPeriod: null, platform: "Mercor", currency: "EUR" })),
    },
    proWork: { findFirst: vi.fn(async () => null) },
    proSession: { create: vi.fn(async () => (created.session++, { id: "s1" })) },
    proReminder: { count: vi.fn(async () => 0), create: vi.fn(async () => (created.reminder++, { id: "r1" })) },
    proReminderCategory: { findFirst: vi.fn(async () => null) },
  }),
  appDbNull: () => null,
  appJobReader: () => ({}),
}));
vi.mock("@/lib/app/fx-rate", () => ({ rateOn: vi.fn(async () => 1) }));
vi.mock("@/lib/app/secret-box", () => ({ seal: (x: unknown) => x ?? null }));
vi.mock("@/lib/app/account-transaction", () => ({
  accountTransaction: async (_id: string, fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      finEntry: { findFirst: async () => ({ id: "e1", earningPeriod: null, platform: "Mercor", currency: "EUR" }), update: async () => (created.updated++, {}) },
      finStatement: { findFirst: async () => null },
    }),
}));

import { addEntry, updateEntry } from "./app-finance";
import { logSession } from "./app-platforms";
import { createReminders } from "./app-reminders";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
  created.entry = created.session = created.reminder = created.updated = 0;
  account.timezone = "Europe/Lisbon";
});
afterEach(() => vi.useRealTimers());

const entry = (date: string, status: "PAID" | "PENDING" = "PAID") => addEntry({ kind: "INCOME", date, platform: "Mercor", amount: 10, currency: "EUR", status });
const expense = (date: string) => addEntry({ kind: "EXPENSE", date, amount: 10, currency: "EUR", category: "software" });
const edit = (date: string, status: "PAID" | "PENDING" = "PAID") => updateEntry("e1", { kind: "INCOME", date, platform: "Mercor", amount: 10, currency: "EUR", status });
const session = (date: string) => logSession({ platform: "Outlier", date, hours: "2" });
const reminder = (startDate: string, unit: "NONE" | "MONTH" = "NONE") => createReminders([{ title: "Seguimento", startDate, unit, interval: 1, leadDays: 0, email: true }]);

describe("addEntry date limits", () => {
  it("paid earnings: today and the past; the future is refused with its own code", async () => {
    expect(await entry("2026-11-26")).toMatchObject({ ok: true });
    expect(await entry("2025-01-01")).toMatchObject({ ok: true });
    expect(await entry("2026-11-27")).toEqual({ ok: false, error: "date_future_paid" });
    expect(await entry("2099-01-01")).toEqual({ ok: false, error: "date_future_paid" });
    expect(await entry("2010-01-01")).toEqual({ ok: false, error: "date_too_old" });
    expect(created.entry).toBe(2);
  });
  it("pending earnings: an expected payment up to 365 days ahead", async () => {
    expect(await entry("2026-12-15", "PENDING")).toMatchObject({ ok: true });
    expect(await entry("2027-11-26", "PENDING")).toMatchObject({ ok: true });
    expect(await entry("2027-11-27", "PENDING")).toEqual({ ok: false, error: "date_too_far" });
  });
  it("expenses are never in the future", async () => {
    expect(await expense("2026-11-26")).toMatchObject({ ok: true });
    expect(await expense("2026-11-27")).toEqual({ ok: false, error: "date_future_paid" });
  });
  it("uses the account's time zone for today (UTC+14 is already on the 27th; New York at 21:30 is still the 26th)", async () => {
    account.timezone = "Pacific/Kiritimati";
    expect(await entry("2026-11-27")).toMatchObject({ ok: true });
    vi.setSystemTime(new Date("2026-11-27T02:30:00Z")); // 21:30 on the 26th in New York
    account.timezone = "America/New_York";
    expect(await entry("2026-11-27")).toEqual({ ok: false, error: "date_future_paid" });
    expect(await entry("2026-11-26")).toMatchObject({ ok: true });
  });
});

describe("updateEntry date limits (same rules as addEntry)", () => {
  it("refuses a paid entry moved to the future, accepts a pending one", async () => {
    expect(await edit("2026-11-27")).toEqual({ ok: false, error: "date_future_paid" });
    expect(await edit("2026-12-20", "PENDING")).toMatchObject({ ok: true });
    expect(await edit("2026-11-20")).toMatchObject({ ok: true });
    expect(await edit("2028-01-01", "PENDING")).toEqual({ ok: false, error: "date_too_far" });
    expect(created.updated).toBe(2);
  });
});

describe("logSession date limits", () => {
  it("hours are logged for today or earlier", async () => {
    expect(await session("2026-11-26")).toMatchObject({ ok: true });
    expect(await session("2026-11-27")).toEqual({ ok: false, error: "invalid" });
    expect(await session("2099-01-01")).toEqual({ ok: false, error: "invalid" });
    expect(created.session).toBe(1);
  });
});

describe("createReminders date limits", () => {
  it("a one-off reminder is for today or later; a repeating series may start in the past", async () => {
    expect(await reminder("2026-11-26")).toMatchObject({ ok: true });
    expect(await reminder("2026-12-01")).toMatchObject({ ok: true });
    expect(await reminder("2020-01-01")).toEqual({ ok: false, error: "date_past" });
    expect(await reminder("2026-11-25")).toEqual({ ok: false, error: "date_past" });
    expect(await reminder("2026-01-20", "MONTH")).toMatchObject({ ok: true });
    expect(created.reminder).toBe(3);
  });
});
