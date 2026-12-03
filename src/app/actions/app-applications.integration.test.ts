import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-519 · move / undo / delete / restore of applications against the local MySQL (never a remote database).
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-applications.integration.test.ts
 * Uses a throwaway account id (no account row is needed: applications reference the account by id only) and removes
 * everything it created at the end.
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
import { moveApplication, removeApplication, restoreApplication, setupHired, undoMove } from "./app-applications";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-519 applications in local MySQL", () => {
  const account = `app519-${randomUUID().slice(0, 12)}`;
  const other = `app519-other-${randomUUID().slice(0, 8)}`;
  // Supabase has foreign keys from App rows to the account (MySQL does not): the throwaway ids need a row there.
  beforeAll(() => ensureTestAccounts(account, other));

  beforeAll(() => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    user.id = account;
    user.paid = true;
  });
  afterAll(async () => {
    for (const acc of [account, other]) {
      const apps = await prisma.proApplication.findMany({ where: { accountId: acc }, select: { id: true } });
      await prisma.proApplicationEvent.deleteMany({ where: { applicationId: { in: apps.map((a) => a.id) } } });
      await prisma.proApplication.deleteMany({ where: { accountId: acc } });
      await prisma.proWork.deleteMany({ where: { accountId: acc } });
    }
  });

  const make = async (status = "SAVED", acc = account) => {
    const row = await prisma.proApplication.create({ data: { accountId: acc, title: "QA role", company: "QA Co", status, source: "MANUAL", notes: "keep me" } });
    await prisma.proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: status } });
    return row;
  };

  it("move then undo puts back the exact fields and removes the history event", async () => {
    const row = await make("SAVED");
    const r = await moveApplication(row.id, "APPLIED");
    expect(r.ok && r.undo).toBeTruthy();
    const moved = await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } });
    expect(moved.status).toBe("APPLIED");
    expect(moved.appliedAt).not.toBeNull();
    expect(await prisma.proApplicationEvent.count({ where: { applicationId: row.id } })).toBe(2);
    expect(await undoMove((r as { undo: string }).undo)).toEqual({ ok: true, id: row.id });
    const back = await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } });
    expect(back.status).toBe("SAVED");
    expect(back.appliedAt).toBeNull();
    expect(back.remindAt).toBeNull();
    expect(back.lastChangeAt.getTime()).toBe(row.lastChangeAt.getTime());
    expect(await prisma.proApplicationEvent.count({ where: { applicationId: row.id } })).toBe(1);
  });

  it("undo is refused when the row moved again, and a token cannot be replayed on another account", async () => {
    const row = await make("SAVED");
    const r = (await moveApplication(row.id, "APPLIED")) as { undo: string };
    await moveApplication(row.id, "INTERVIEW");
    expect(await undoMove(r.undo)).toEqual({ ok: false, error: "invalid" });
    user.id = other;
    expect(await undoMove(r.undo)).toEqual({ ok: false, error: "invalid" });
    user.id = account;
  });

  it("moving to WORKING opens a work; undo removes it while nothing is logged against it", async () => {
    const row = await make("OFFER");
    const r = (await moveApplication(row.id, "WORKING")) as { undo: string; hired: boolean };
    expect(r.hired).toBe(true);
    expect(await prisma.proWork.count({ where: { accountId: account, applicationId: row.id } })).toBe(1);
    await undoMove(r.undo);
    expect(await prisma.proWork.count({ where: { accountId: account, applicationId: row.id } })).toBe(0);
    expect((await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("OFFER");
  });

  it("delete then restore recreates the same id, fields and history", async () => {
    const row = await make("SAVED");
    await moveApplication(row.id, "APPLIED");
    const before = await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } });
    const events = await prisma.proApplicationEvent.findMany({ where: { applicationId: row.id }, orderBy: { at: "asc" } });
    const r = (await removeApplication(row.id)) as { ok: true; undo: string };
    expect(r.ok).toBe(true);
    expect(await prisma.proApplication.findUnique({ where: { id: row.id } })).toBeNull();
    expect(await prisma.proApplicationEvent.count({ where: { applicationId: row.id } })).toBe(0);
    expect(await restoreApplication(r.undo)).toEqual({ ok: true, id: row.id });
    const after = await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } });
    expect({ ...after }).toEqual({ ...before });
    const evAfter = await prisma.proApplicationEvent.findMany({ where: { applicationId: row.id }, orderBy: { at: "asc" } });
    expect(evAfter.map((e) => [e.id, e.from, e.to, e.at.getTime()])).toEqual(events.map((e) => [e.id, e.from, e.to, e.at.getTime()]));
    // Restoring twice is refused (the id exists again).
    expect(await restoreApplication(r.undo)).toEqual({ ok: false, error: "invalid" });
  });

  it("free plan: no reactivation beyond 15 active, and a restore that would pass 15 is refused", async () => {
    user.paid = false;
    const closed = await make("REJECTED");
    const active = await make("APPLIED");
    const del = (await removeApplication(active.id)) as { undo: string };
    const filler = await Promise.all(Array.from({ length: 15 }, () => make("SAVED")));
    expect(await moveApplication(closed.id, "APPLIED")).toEqual({ ok: false, error: "free_limit" });
    expect(await restoreApplication(del.undo)).toEqual({ ok: false, error: "free_limit" });
    // Moving between closed stages is always fine.
    expect((await moveApplication(closed.id, "NO_REPLY")).ok).toBe(true);
    await prisma.proApplication.deleteMany({ where: { id: { in: filler.map((f) => f.id) } } });
    expect((await restoreApplication(del.undo)).ok).toBe(true);
    user.paid = true;
  });

  it("a move token is single use: replayed after the row came back to the same stage, it is refused (QA M4)", async () => {
    const row = await make("SAVED");
    const r = (await moveApplication(row.id, "APPLIED")) as { undo: string };
    expect((await undoMove(r.undo)).ok).toBe(true);
    await moveApplication(row.id, "APPLIED");
    expect(await undoMove(r.undo)).toEqual({ ok: false, error: "invalid" });
    expect((await prisma.proApplication.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("APPLIED");
  });

  it("setupHired only saves while the application is Working (QA M3); a restore of a job already back is `duplicate`", async () => {
    const row = await make("OFFER");
    const r = (await moveApplication(row.id, "WORKING")) as { undo: string };
    await undoMove(r.undo);
    expect(await setupHired(row.id, { rate: 10, currency: "USD", payType: "HOURLY", payCadence: null, payDay: null })).toEqual({ ok: false, error: "invalid" });
    const withJob = await prisma.proApplication.create({ data: { accountId: account, title: "QA job", status: "SAVED", source: "SITE", jobSlug: `qa-519-${randomUUID().slice(0, 6)}` } });
    const del = (await removeApplication(withJob.id)) as { undo: string };
    await prisma.proApplication.create({ data: { accountId: account, title: "QA job again", status: "SAVED", source: "SITE", jobSlug: withJob.jobSlug } });
    expect(await restoreApplication(del.undo)).toEqual({ ok: false, error: "duplicate" });
  });

  it("another account's application is not found", async () => {
    const foreign = await make("SAVED", other);
    expect(await moveApplication(foreign.id, "APPLIED")).toEqual({ ok: false, error: "not_found" });
    expect(await removeApplication(foreign.id)).toEqual({ ok: false, error: "not_found" });
  });
});
