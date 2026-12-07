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
    academyLearner: { findUnique: async () => ({ jobPrepConsentAt: new Date(), jobPrepConsentVersion: "2026-11-30", cvAiConsentAt: null, cvAiConsentVersion: null }) },
  }),
}));
vi.mock("@/lib/app/settings", () => ({ codexConsentOn: async () => true }));
const keys: (string | undefined)[] = [];
const storedModels: string[] = [];
vi.mock("./cost", () => ({ recordAiUsage: async (item: unknown, calls: { model: string }[], _now: Date, keyBase?: string) => (recorded.push(item), keys.push(keyBase), storedModels.push(...calls.map((c) => c.model)), { recorded: calls.length, alerted: false }) }));

import { extendLease, issueClaimToken, recordWorkerUsage, verifyClaimToken } from "./worker-ops";

const call = { model: "claude-opus-5-5", attempt: 1, call: 0, outcome: "ok" as const, inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 };

describe("worker bookkeeping (APP-556 round 2)", () => {
  beforeEach(() => {
    recorded.length = 0;
    keys.length = 0;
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
    expect(await recordWorkerUsage("JOB_PREP", "held", [call], { kindHint: "CREATE" }, NOW)).toEqual({ recorded: 1, status: 200 });
    expect(recorded[0]).toMatchObject({ kind: "JOB_PREP", itemId: "held", learnerId: "a" });
  });

  it("extend: only a lease still held; an expired one is refused (another runner may take it)", async () => {
    expect(await extendLease("JOB_PREP", "held", NOW)).toEqual({ ok: true, status: 200 });
    expect(await extendLease("JOB_PREP", "expired", NOW)).toEqual({ ok: false, status: 409 });
    expect(await extendLease("JOB_PREP", "done", NOW)).toEqual({ ok: false, status: 409 });
  });

  it("R3-I2: claim tokens are issued by the server, bound to the item, and key the usage", async () => {
    const t = issueClaimToken("JOB_PREP", "expired", new Date(NOW.getTime() - 40 * 60_000));
    expect(verifyClaimToken("JOB_PREP", "expired", t)).not.toBeNull();
    expect(verifyClaimToken("JOB_PREP", "held", t)).toBeNull();
    expect(verifyClaimToken("CV_AI", "expired", t)).toBeNull();
    expect(verifyClaimToken("JOB_PREP", "expired", t.replace(/.$/, (c) => (c === "A" ? "B" : "A")))).toBeNull();
    // Lease expired 40 min after the claim: the call was billed, so it is recorded (no state change), keyed by the token.
    expect(await recordWorkerUsage("JOB_PREP", "expired", [call], { claimToken: t }, NOW)).toEqual({ recorded: 1, status: 200 });
    expect(keys).toEqual([t]);
    // Also a closed item, within the window.
    expect((await recordWorkerUsage("JOB_PREP", "done", [call], { claimToken: issueClaimToken("JOB_PREP", "done", NOW) }, NOW)).status).toBe(200);
    // A forged token, and one too old.
    expect((await recordWorkerUsage("JOB_PREP", "done", [call], { claimToken: "abc.xyz" }, NOW)).status).toBe(403);
    expect((await recordWorkerUsage("JOB_PREP", "done", [call], { claimToken: issueClaimToken("JOB_PREP", "done", new Date(NOW.getTime() - 4 * 3_600_000)) }, NOW)).status).toBe(409);
    // Two claims of the same item have different tokens, so their call 0 never collide.
    expect(issueClaimToken("JOB_PREP", "x", NOW)).not.toBe(issueClaimToken("JOB_PREP", "x", new Date(NOW.getTime() + 1)));
  });
});

describe("R4-L1 / worker QA 3 · Codex usage without Codex consent", () => {
  beforeEach(() => {
    storedModels.length = 0;
    preps = [{ id: "held", accountId: "a", kind: null, status: "RUNNING", leaseUntil: new Date(NOW.getTime() + 60_000) }];
  });
  it("the paid calls of the report are stored, the Codex ones refused: 403 + breach (the € cap never undercounts)", async () => {
    const codex = { ...call, model: "codex-gpt-5.5-codex", call: 1 };
    // The account is on the 2026-11-30 text (Anthropic only): Codex is not allowed.
    expect(await recordWorkerUsage("JOB_PREP", "held", [call, codex], undefined, NOW)).toEqual({ recorded: 1, status: 403, breach: true });
    expect(storedModels).toEqual(["claude-opus-5-5"]);
    expect(await recordWorkerUsage("JOB_PREP", "held", [codex], undefined, NOW)).toEqual({ recorded: 0, status: 403, breach: true });
    expect(storedModels).toEqual(["claude-opus-5-5"]);
  });
});
