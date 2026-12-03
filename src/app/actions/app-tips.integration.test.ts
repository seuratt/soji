import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * APP-536 · markTip and the uiTips column against the local MySQL (never a remote database):
 * - only allowlisted ids are written, idempotent, kept in order;
 * - the data export includes uiTips and the account deletion clears it.
 * Run with: SOJI_APPS_MYSQL_TEST=1 npx vitest run src/app/actions/app-tips.integration.test.ts
 */
const user = vi.hoisted(() => ({ id: "" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: async () => ({ account: user.id ? { id: user.id } : null, ent: { can: () => true } }),
}));

import { prisma, testAppDb } from "@/test-support/dual-db";
import { markTip } from "./app-tips";
import { deleteAccountData, exportAccount } from "@/lib/app/account-data";

const run = process.env.SOJI_APPS_MYSQL_TEST === "1";

describe.skipIf(!run)("APP-536 markTip in local MySQL", () => {
  let id = "";
  beforeAll(async () => {
    const u = new URL(process.env.DATABASE_URL ?? "");
    if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Local MySQL only");
    vi.stubEnv("APP_DB", testAppDb());
    const acc = await prisma.academyLearner.create({ data: { email: `app536-${randomUUID().slice(0, 8)}@example.test`, name: "Tips" } });
    id = acc.id;
    user.id = id;
  });
  afterAll(async () => {
    await prisma.subEvent.deleteMany({ where: { accountId: id } });
    await prisma.academyLearner.deleteMany({ where: { id } });
    vi.unstubAllEnvs();
  });

  it("writes allowlisted ids once, in order, and refuses anything else", async () => {
    expect(await markTip("cmdk")).toEqual({ ok: true });
    expect(await markTip("compare-jobs")).toEqual({ ok: true });
    expect(await markTip("cmdk")).toEqual({ ok: true });
    expect(await markTip("hack")).toEqual({ ok: false, error: "invalid" });
    expect(await markTip({ toString: () => "cmdk" })).toEqual({ ok: false, error: "invalid" });
    const row = await prisma.academyLearner.findUnique({ where: { id }, select: { uiTips: true } });
    const t = typeof row?.uiTips === "string" ? JSON.parse(row.uiTips) : row?.uiTips;
    expect(t).toEqual({ seen: ["cmdk", "compare-jobs"], celebrated: [] });
  });

  it("parallel marks are all kept (locked writes, no lost update)", async () => {
    const ids = ["capture-key", "status-menu", "paste-sheet", "cmdk", "compare-jobs"] as const;
    await prisma.academyLearner.update({ where: { id }, data: { uiTips: { seen: [], celebrated: ["goal:2026-11"] } } });
    const r = await Promise.all(ids.map((x) => markTip(x)));
    expect(r.every((x) => x.ok)).toBe(true);
    const row = await prisma.academyLearner.findUnique({ where: { id }, select: { uiTips: true } });
    const t = typeof row?.uiTips === "string" ? JSON.parse(row.uiTips) : row?.uiTips;
    expect([...t.seen].sort()).toEqual([...ids].sort());
    expect(t.celebrated).toEqual(["goal:2026-11"]);
  });

  it("refuses when signed out", async () => {
    user.id = "";
    expect(await markTip("cmdk")).toEqual({ ok: false, error: "signed_out" });
    user.id = id;
  });

  it("export includes uiTips; deletion clears it", async () => {
    const payload = (await exportAccount(id)) as { account?: { uiTips?: unknown } };
    expect(JSON.stringify(payload.account?.uiTips ?? null)).toContain("compare-jobs");
    await deleteAccountData(id);
    const row = await prisma.academyLearner.findUnique({ where: { id }, select: { uiTips: true, deletedAt: true } });
    expect(row?.deletedAt).toBeTruthy();
    expect(row?.uiTips).toBeNull();
  });
});
