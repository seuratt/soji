import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const access = { reason: null as null | "signed_out" | "forbidden" };
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/entitlements-server", () => {
  class AppAccessError extends Error {
    constructor(public reason: string) {
      super(reason);
    }
  }
  return {
    AppAccessError,
    requireFeature: vi.fn(async () => {
      if (access.reason) throw new AppAccessError(access.reason);
      return { account: { id: "acc1" }, ent: { paid: true } };
    }),
  };
});
const rows = new Map<string, { id: string; accountId: string; status: string; appliedAt: Date | null }>();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    proApplication: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; accountId: string } }) => [...rows.values()].find((r) => r.id === where.id && r.accountId === where.accountId) ?? null),
      update: vi.fn(async () => ({})),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "new1", ...data })),
      delete: vi.fn(async () => ({})),
    },
    proApplicationEvent: { create: vi.fn(async () => ({})), deleteMany: vi.fn(async () => ({})) },
    cvVersion: { findFirst: vi.fn(async () => null) },
    job: { findUnique: vi.fn(async () => null) },
    $transaction: vi.fn(async (ops: unknown[]) => ops),
  },
}));

import { prisma } from "@/lib/prisma";
import { changeStatus, createApplication, deleteApplication, updateApplication } from "./app-applications";

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.stubEnv("APP_DB", "mysql");
  access.reason = null;
  rows.clear();
  rows.set("a1", { id: "a1", accountId: "acc1", status: "SAVED", appliedAt: null });
  rows.set("b1", { id: "b1", accountId: "someone-else", status: "SAVED", appliedAt: null });
  vi.mocked(prisma.proApplication.update).mockClear();
});

describe("application actions guard every write", () => {
  it("free plan cannot write (forbidden) and nothing is touched", async () => {
    access.reason = "forbidden";
    expect(await changeStatus("a1", "APPLIED")).toEqual({ ok: false, error: "forbidden" });
    expect(await createApplication({ title: "X", externalUrl: "https://x.test" })).toEqual({ ok: false, error: "forbidden" });
    expect(prisma.proApplication.update).not.toHaveBeenCalled();
  });
  it("signed out", async () => {
    access.reason = "signed_out";
    expect(await deleteApplication("a1")).toEqual({ ok: false, error: "signed_out" });
  });
  it("another account's row is not found", async () => {
    expect(await changeStatus("b1", "APPLIED")).toEqual({ ok: false, error: "not_found" });
    expect(await updateApplication("b1", { notes: "x" })).toEqual({ ok: false, error: "not_found" });
  });
  it("rejects unknown statuses and bad links", async () => {
    expect(await changeStatus("a1", "HIRED")).toEqual({ ok: false, error: "invalid" });
    expect(await createApplication({ title: "X", externalUrl: "javascript:alert(1)" })).toEqual({ ok: false, error: "invalid" });
  });
  it("valid change writes the patch with a reminder", async () => {
    expect(await changeStatus("a1", "APPLIED")).toEqual({ ok: true, id: "a1" });
    const data = vi.mocked(prisma.proApplication.update).mock.calls[0]![0].data as { status: string; remindAt: Date };
    expect(data.status).toBe("APPLIED");
    expect(data.remindAt).toBeInstanceOf(Date);
  });
  it("a CV version from another account is never attached (Market Match apply)", async () => {
    vi.mocked(prisma.proApplication.create).mockClear();
    await createApplication({ title: "X", externalUrl: "https://x.test", cvVersionId: "someone-elses" });
    const data = vi.mocked(prisma.proApplication.create).mock.calls[0]![0].data as { cvVersionId: string | null };
    expect(data.cvVersionId).toBeNull();
  });
});
