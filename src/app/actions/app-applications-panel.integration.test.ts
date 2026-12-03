import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-520 · application panel data and the free-plan limit on CSV import, against the local MySQL (never remote).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-applications-panel.integration.test.ts
 * Throwaway account ids; everything created is removed at the end.
 */
const user = vi.hoisted(() => ({ id: "", paid: true }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return { AppAccessError, requireFeature: async () => ({ account: { id: user.id }, ent: { paid: user.paid } }) };
});

import { ensureTestAccounts, prisma } from "@/test-support/dual-db";
import { applicationPanelData, moveApplication, undoMove } from "./app-applications";
import { importApplications } from "./app-platforms";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-520 applications in local MySQL", () => {
  const paid = `app520-${randomUUID().slice(0, 12)}`;
  const free = `app520-free-${randomUUID().slice(0, 8)}`;
  const other = `app520-other-${randomUUID().slice(0, 8)}`;
  // Supabase has foreign keys from App rows to the account (MySQL does not): the throwaway ids need a row there.
  beforeAll(() => ensureTestAccounts(paid, other));

  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = paid;
    user.paid = true;
    // The free-plan import locks the account row (QA M6): the throwaway free accounts need one.
    for (const id of [free, `${free}-race`]) await prisma.academyLearner.create({ data: { id, email: `${id}@example.test`, name: "APP-520 test" } });
  });
  afterAll(async () => {
    await prisma.academyLearner.deleteMany({ where: { id: { in: [free, `${free}-race`] } } });
    for (const acc of [paid, free, `${free}-race`, other]) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: acc }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: acc } });
    }
  });

  it("panel data: history oldest first, no CV, the automatic reminder only while Applied; other accounts get not_found", async () => {
    const row = await prisma.proApplication.create({
      data: { accountId: paid, title: "Panel role", company: "Co", status: "APPLIED", source: "MANUAL", appliedAt: new Date("2026-11-20T10:00:00Z"), remindAt: new Date("2026-11-27T10:00:00Z") },
    });
    await prisma.proApplicationEvent.createMany({
      data: [
        { applicationId: row.id, from: null, to: "SAVED", at: new Date("2026-11-19T10:00:00Z") },
        { applicationId: row.id, from: "SAVED", to: "APPLIED", at: new Date("2026-11-20T10:00:00Z") },
      ],
    });
    const r = await applicationPanelData(row.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.to)).toEqual(["SAVED", "APPLIED"]);
    expect(r.cv).toBeNull();
    expect(r.remindAt).toBe("2026-11-27T10:00:00.000Z");
    user.id = other;
    expect(await applicationPanelData(row.id)).toEqual({ ok: false, error: "not_found" });
    user.id = paid;
  });

  it("panel data follows a move and its undo (the panel re-reads it when the status changes)", async () => {
    const row = await prisma.proApplication.create({
      data: { accountId: paid, title: "Timeline role", company: "Co", status: "SAVED", source: "MANUAL" },
    });
    await prisma.proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: "SAVED", at: new Date("2026-11-19T10:00:00Z") } });
    const moved = await moveApplication(row.id, "APPLIED");
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    const after = await applicationPanelData(row.id);
    expect(after.ok && after.events.map((e) => e.to)).toEqual(["SAVED", "APPLIED"]);
    const undone = await undoMove(moved.undo!);
    expect(undone.ok).toBe(true);
    const back = await applicationPanelData(row.id);
    expect(back.ok && back.events.map((e) => e.to)).toEqual(["SAVED"]);
  });

  it("free plan: an import never passes 15 active; closed outcomes always come in", async () => {
    user.id = free;
    user.paid = false;
    await prisma.proApplication.createMany({
      data: Array.from({ length: 13 }, (_, i) => ({ accountId: free, title: `Existing ${i}`, company: "Co", status: "APPLIED", source: "MANUAL" })),
    });
    const rows = [
      ...Array.from({ length: 4 }, (_, i) => ({ title: `New active ${i}`, company: "Co", status: "applied", appliedAt: null, url: null, notes: null })),
      { title: "Old rejected", company: "Co", status: "rejected", appliedAt: null, url: null, notes: null },
    ];
    const r = await importApplications(rows);
    expect(r).toMatchObject({ ok: true, added: 3, limited: 2 });
    const active = await prisma.proApplication.count({ where: { accountId: free, status: { notIn: ["REJECTED", "NO_REPLY", "WITHDRAWN"] } } });
    expect(active).toBe(15);
    expect(await prisma.proApplication.count({ where: { accountId: free, title: "Old rejected" } })).toBe(1);
    user.id = paid;
    user.paid = true;
  });

  it("free plan: two imports at the same time still stop at 15 active (one transaction with the account locked)", async () => {
    user.id = `${free}-race`;
    user.paid = false;
    const batch = (tag: string) => Array.from({ length: 12 }, (_, i) => ({ title: `Race ${tag} ${i}`, company: "Co", status: "applied", appliedAt: null, url: null, notes: null }));
    const [a, b] = await Promise.all([importApplications(batch("a")), importApplications(batch("b"))]);
    expect(a.ok && b.ok).toBe(true);
    const active = await prisma.proApplication.count({ where: { accountId: `${free}-race`, status: { notIn: ["REJECTED", "NO_REPLY", "WITHDRAWN"] } } });
    expect(active).toBe(15);
    user.id = paid;
    user.paid = true;
  });

  it("paid plan: no limit", async () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ title: `Paid ${i}`, company: "Co", status: "applied", appliedAt: null, url: null, notes: null }));
    const r = await importApplications(rows);
    expect(r).toMatchObject({ ok: true, added: 20 });
    expect((r as { limited?: number }).limited).toBeUndefined();
  });
});
