import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory queues; no database. APP-556 round 2: usage only for leased items; extend only a lease still held.
const NOW = new Date("2026-12-02T12:00:00Z");
type Row = { id: string; accountId: string; kind: string | null; status: string; leaseUntil: Date | null };
let preps: Row[] = [];
const recorded: unknown[] = [];
const matches = (r: Row, where: Record<string, unknown>) =>
  r.id === where.id && r.status === where.status && (!where.leaseUntil || (!!r.leaseUntil && r.leaseUntil >= (where.leaseUntil as { gte: Date }).gte));
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    jobPrep: {
      findUnique: async ({ where }: { where: { id: string } }) => preps.find((r) => r.id === where.id) ?? null,
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: { leaseUntil: Date } }) => {
        const hit = preps.filter((r) => matches(r, where));
        hit.forEach((r) => (r.leaseUntil = data.leaseUntil));
        return { count: hit.length };
      },
    },
    aiCvRequest: { findUnique: async () => null, updateMany: async () => ({ count: 0 }) },
  }),
}));
vi.mock("./cost", () => ({ recordAiUsage: async (item: unknown, calls: unknown[]) => (recorded.push(item), { recorded: calls.length, alerted: false }) }));

import { extendLease, recordWorkerUsage } from "./worker-ops";

const call = { model: "claude-opus-5-5", attempt: 1, call: 0, outcome: "ok" as const, inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 };

describe("worker bookkeeping (APP-556 round 2)", () => {
  beforeEach(() => {
    recorded.length = 0;
    preps = [
      { id: "held", accountId: "a", kind: null, status: "RUNNING", leaseUntil: new Date(NOW.getTime() + 60_000) },
      { id: "expired", accountId: "a", kind: "MESSAGE", status: "RUNNING", leaseUntil: new Date(NOW.getTime() - 1) },
      { id: "done", accountId: "a", kind: null, status: "READY", leaseUntil: null },
    ];
  });

  it("usage: unknown → 404, closed or expired → 409, nothing recorded; leased → recorded with the row's kind", async () => {
    expect(await recordWorkerUsage("JOB_PREP", "nope", [call], undefined, NOW)).toEqual({ recorded: 0, status: 404 });
    expect(await recordWorkerUsage("JOB_PREP", "done", [call], undefined, NOW)).toEqual({ recorded: 0, status: 409 });
    expect(await recordWorkerUsage("JOB_PREP", "expired", [call], undefined, NOW)).toEqual({ recorded: 0, status: 409 });
    expect(recorded).toHaveLength(0);
    expect(await recordWorkerUsage("JOB_PREP", "held", [call], "CREATE", NOW)).toEqual({ recorded: 1, status: 200 });
    expect(recorded[0]).toMatchObject({ kind: "JOB_PREP", itemId: "held", learnerId: "a" });
  });

  it("extend: only a lease still held; an expired one is refused (another runner may take it)", async () => {
    expect(await extendLease("JOB_PREP", "held", NOW)).toEqual({ ok: true, status: 200 });
    expect(await extendLease("JOB_PREP", "expired", NOW)).toEqual({ ok: false, status: 409 });
    expect(await extendLease("JOB_PREP", "done", NOW)).toEqual({ ok: false, status: 409 });
  });
});
