import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-528 · platform panel data and delete / restore (hours, works, platform details) against the local MySQL (never a
 * remote database). Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-platforms-v2.integration.test.ts
 * Uses throwaway accounts and removes everything it created.
 */
const user = vi.hoisted(() => ({ id: "", timezone: "Europe/Lisbon", financeCurrency: "EUR" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, requireFeature: async () => ({ account: { id: user.id, timezone: user.timezone, financeCurrency: user.financeCurrency } }) };
});

import { prisma } from "@/test-support/dual-db";
import { platformPanelData, removePlatform, removeSession, removeWork, restorePlatform, restoreSession, restoreWork, setPlatformStage } from "./app-platforms-v2";
import { countExistingSessions, importSessions } from "./app-platforms";
import { accountToday } from "@/lib/app/date-guards";
import { addDays } from "@/lib/app/calendar";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-528 platforms in local MySQL", () => {
  const account = `app528-${randomUUID().slice(0, 12)}`;
  const other = `app528-other-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
    for (const id of [account, other]) await prisma.academyLearner.create({ data: { id, email: `${id}@example.test`, name: "APP-528 test" } });
  });
  afterAll(async () => {
    const ids = [account, other];
    await prisma.finEntry.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proSession.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proWork.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.proPlatform.deleteMany({ where: { accountId: { in: ids } } });
    await prisma.academyLearner.deleteMany({ where: { id: { in: ids } } });
  });

  it("panel data: details, works by platform key and that platform's hours only", async () => {
    await prisma.proPlatform.create({ data: { accountId: account, name: "QA Plat", rateCents: 2500, currency: "USD" } });
    const w = await prisma.proWork.create({ data: { accountId: account, title: "Rater", company: "qa plat ", status: "ACTIVE" } });
    await prisma.proWork.create({ data: { accountId: account, title: "No platform", company: null } });
    await prisma.proSession.create({ data: { accountId: account, platform: "QA Plat", date: new Date("2026-11-10T00:00:00Z"), minutes: 90 } });
    await prisma.proSession.create({ data: { accountId: account, platform: "Other", date: new Date("2026-11-10T00:00:00Z"), minutes: 30 } });
    await prisma.proWork.create({ data: { accountId: other, title: "Not mine", company: "QA Plat" } });
    const r = await platformPanelData("QA Plat");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.platform?.rateCents).toBe(2500);
    expect(r.works.map((x) => x.id)).toEqual([w.id]);
    expect(r.sessions.map((s) => s.minutes)).toEqual([90]);
    const none = await platformPanelData("__none");
    expect(none.ok && none.works.map((x) => x.title)).toEqual(["No platform"]);
  });

  it("remove then restore a session brings back the same id", async () => {
    const s = await prisma.proSession.create({ data: { accountId: account, platform: "QA Plat", date: new Date("2026-11-11T00:00:00Z"), minutes: 45, note: "n" } });
    const r = await removeSession(s.id);
    expect(r.ok && r.undo).toBeTruthy();
    expect(await prisma.proSession.findUnique({ where: { id: s.id } })).toBeNull();
    expect(await restoreSession((r as { undo: string }).undo)).toEqual({ ok: true, id: s.id });
    expect((await prisma.proSession.findUnique({ where: { id: s.id } }))?.minutes).toBe(45);
    // The token restores once while the row is back.
    expect((await restoreSession((r as { undo: string }).undo)).ok).toBe(false);
  });

  it("remove a work unlinks its incomes and hours; restore links them back", async () => {
    const w = await prisma.proWork.create({ data: { accountId: account, title: "Linked", company: "QA Plat" } });
    const e = await prisma.finEntry.create({ data: { accountId: account, kind: "INCOME", date: new Date("2026-11-10T00:00:00Z"), platform: "QA Plat", amountCents: 1000, currency: "EUR", fxRate: 1, baseCurrency: "EUR", amountBaseCents: 1000, status: "PAID", workId: w.id } });
    const s = await prisma.proSession.create({ data: { accountId: account, platform: "QA Plat", date: new Date("2026-11-10T00:00:00Z"), minutes: 60, workId: w.id } });
    const r = await removeWork(w.id);
    expect(r.ok).toBe(true);
    expect((await prisma.finEntry.findUnique({ where: { id: e.id } }))?.workId).toBeNull();
    expect((await prisma.proSession.findUnique({ where: { id: s.id } }))?.workId).toBeNull();
    expect((await restoreWork((r as { undo: string }).undo)).ok).toBe(true);
    expect((await prisma.finEntry.findUnique({ where: { id: e.id } }))?.workId).toBe(w.id);
    expect((await prisma.proSession.findUnique({ where: { id: s.id } }))?.workId).toBe(w.id);
  });

  it("remove then restore platform details; refused if the same name was saved again meanwhile", async () => {
    const p = await prisma.proPlatform.create({ data: { accountId: account, name: "Details QA", payDay: "todas as sextas" } });
    const r = await removePlatform(p.id);
    expect(r.ok).toBe(true);
    expect((await restorePlatform((r as { undo: string }).undo)).ok).toBe(true);
    expect((await prisma.proPlatform.findUnique({ where: { id: p.id } }))?.payDay).toBe("todas as sextas");
    const r2 = await removePlatform(p.id);
    await prisma.proPlatform.create({ data: { accountId: account, name: "Details QA" } });
    expect((await restorePlatform((r2 as { undo: string }).undo)).ok).toBe(false);
  });

  it("tokens are bound to the account", async () => {
    const s = await prisma.proSession.create({ data: { accountId: account, platform: "QA Plat", date: new Date("2026-11-12T00:00:00Z"), minutes: 30 } });
    const r = await removeSession(s.id);
    user.id = other;
    try {
      expect((await restoreSession((r as { undo: string }).undo)).ok).toBe(false);
      expect((await removeSession("nope")).ok).toBe(false);
    } finally {
      user.id = account;
    }
  });

  it("manual stage creates the details when missing, and back to automatic", async () => {
    expect((await setPlatformStage("Stage QA", "ACTIVE")).ok).toBe(true);
    expect((await prisma.proPlatform.findFirst({ where: { accountId: account, name: "Stage QA" } }))?.stage).toBe("ACTIVE");
    expect((await setPlatformStage("stage qa", null)).ok).toBe(true);
    expect((await prisma.proPlatform.findFirst({ where: { accountId: account, name: "Stage QA" } }))?.stage).toBeNull();
    expect((await setPlatformStage("Stage QA", "NOPE")).ok).toBe(false);
  });

  it("imported hours follow the logged-hours date rule (no future dates)", async () => {
    const today = accountToday(user.timezone);
    const r = await importSessions([
      { date: today, platform: "Import QA", minutes: 60, note: null },
      { date: addDays(today, 3), platform: "Import QA", minutes: 60, note: null },
    ]);
    expect(r).toMatchObject({ ok: true, added: 1, skipped: 1 });
  });

  it("re-importing the same hours adds nothing (QA I3): repeats in the file and saved sessions are skipped", async () => {
    const day = addDays(accountToday(user.timezone), -2);
    const rows = [
      { date: day, platform: "Dup QA", minutes: 45, note: null },
      { date: day, platform: "dup qa", minutes: 45, note: null },
      { date: day, platform: "Dup QA", minutes: 50, note: null },
    ];
    expect(await importSessions(rows)).toMatchObject({ ok: true, added: 2, duplicates: 1 });
    expect(await countExistingSessions(rows)).toEqual({ ok: true, existing: 2 });
    expect(await importSessions(rows)).toMatchObject({ ok: true, added: 0, duplicates: 3 });
    expect(await prisma.proSession.count({ where: { accountId: account, platform: { in: ["Dup QA", "dup qa"] } } })).toBe(2);
  });

  it("panel hours are this platform's even when other platforms logged many more (QA M4)", async () => {
    await prisma.proSession.createMany({ data: Array.from({ length: 450 }, (_, i) => ({ accountId: account, platform: "Busy QA", date: new Date(Date.UTC(2026, 10, 20, 0, 0, i)), minutes: 10 })) });
    await prisma.proSession.create({ data: { accountId: account, platform: "rare qa", date: new Date("2020-01-01T00:00:00Z"), minutes: 20 } });
    const r = await platformPanelData("Rare QA");
    expect(r.ok && r.sessions.map((s) => s.minutes)).toEqual([20]);
  });

  it("restore details is refused when the same platform was saved again in another spelling (QA M6)", async () => {
    const p = await prisma.proPlatform.create({ data: { accountId: account, name: "Case QA" } });
    const r = await removePlatform(p.id);
    await prisma.proPlatform.create({ data: { accountId: account, name: "case qa" } });
    expect((await restorePlatform((r as { undo: string }).undo)).ok).toBe(false);
  });
});
