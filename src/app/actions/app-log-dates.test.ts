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
const created = { entry: 0, session: 0, reminder: 0 };
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    finEntry: { create: vi.fn(async () => (created.entry++, { id: "e1" })) },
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

import { addEntry } from "./app-finance";
import { logSession } from "./app-platforms";
import { createReminders } from "./app-reminders";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
  created.entry = created.session = created.reminder = 0;
  account.timezone = "Europe/Lisbon";
});
afterEach(() => vi.useRealTimers());

const entry = (date: string) => addEntry({ kind: "INCOME", date, platform: "Mercor", amount: 10, currency: "EUR", status: "PAID" });
const session = (date: string) => logSession({ platform: "Outlier", date, hours: "2" });
const reminder = (startDate: string, unit: "NONE" | "MONTH" = "NONE") => createReminders([{ title: "Seguimento", startDate, unit, interval: 1, leadDays: 0, email: true }]);

describe("addEntry date limits", () => {
  it("accepts today and the past, refuses the future and absurdly old dates", async () => {
    expect(await entry("2026-11-26")).toMatchObject({ ok: true });
    expect(await entry("2025-01-01")).toMatchObject({ ok: true });
    expect(await entry("2026-11-27")).toEqual({ ok: false, error: "invalid" });
    expect(await entry("2099-01-01")).toEqual({ ok: false, error: "invalid" });
    expect(await entry("2010-01-01")).toEqual({ ok: false, error: "invalid" });
    expect(created.entry).toBe(2);
  });
  it("uses the account's time zone for today", async () => {
    account.timezone = "Pacific/Kiritimati";
    expect(await entry("2026-11-27")).toMatchObject({ ok: true });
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
    expect(await reminder("2020-01-01")).toEqual({ ok: false, error: "invalid" });
    expect(await reminder("2026-11-25")).toEqual({ ok: false, error: "invalid" });
    expect(await reminder("2026-01-20", "MONTH")).toMatchObject({ ok: true });
    expect(created.reminder).toBe(3);
  });
});
