import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory AiUsage table, settings and mail: no database, no e-mail leaves the test.
const rows: { kind: string; createdAt: Date; costMicroUsd: number; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; [k: string]: unknown }[] = [];
const sent: { to: string; subject: string }[] = [];
let settings = { aiDailyAlertEur: 1, aiMonthlyCapEur: 5, jobPrepEnabled: true, cvAiEnabled: true };
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    aiUsage: {
      findMany: async ({ where }: { where: { createdAt: { gte: Date } } }) => rows.filter((r) => r.createdAt >= where.createdAt.gte),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.push({ ...(data as Record<string, never>), createdAt: new Date(NOW) } as (typeof rows)[number]);
        return data;
      },
    },
  }),
}));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => settings }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async (m: { to: string; subject: string }) => (sent.push(m), { ok: true, provider: "dev" }) }));

const NOW = "2026-12-02T12:00:00Z";
import { aiPaused, aiSpend, capReached, crossesAlert, parseWorkerUsage, recordAiUsage } from "./cost";

const opus = (n: number) => ({ model: "claude-opus-5-5", attempt: 1, outcome: "ok" as const, inputTokens: 0, outputTokens: n, cacheReadTokens: 0, cacheWriteTokens: 0 });

describe("AI cost (APP-559)", () => {
  beforeEach(() => {
    rows.length = 0;
    sent.length = 0;
    settings = { aiDailyAlertEur: 1, aiMonthlyCapEur: 5, jobPrepEnabled: true, cvAiEnabled: true };
    vi.stubEnv("AI_EUR_PER_USD", "1");
  });

  it("pure rules: the cap (0 = none) and the alert fires only on the crossing", () => {
    expect(capReached(5, 5)).toBe(true);
    expect(capReached(4.99, 5)).toBe(false);
    expect(capReached(999, 0)).toBe(false);
    expect(crossesAlert(0.5, 1.2, 1)).toBe(true);
    expect(crossesAlert(1.2, 1.5, 1)).toBe(false);
    expect(crossesAlert(0.5, 0.9, 1)).toBe(false);
    expect(crossesAlert(0, 9, 0)).toBe(false);
  });

  it("parses the worker's usage defensively (bad model, negative or huge numbers, at most 6 calls)", () => {
    const u = parseWorkerUsage([{ model: "claude-sonnet-5-5", attempt: 2, outcome: "rejected", inputTokens: 10.4, outputTokens: -5, cacheReadTokens: "x", cacheWriteTokens: 1e12 }, { model: "BAD MODEL!" }, null]);
    expect(u).toEqual([{ model: "claude-sonnet-5-5", attempt: 2, outcome: "rejected", inputTokens: 10, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 50_000_000 }]);
    expect(parseWorkerUsage(Array.from({ length: 9 }, () => opus(1)))).toHaveLength(6);
    expect(parseWorkerUsage("nope")).toEqual([]);
  });

  it("stores one row per call with its cost, and totals today/month per kind", async () => {
    // 50 000 output tokens on Opus 5.5 = $1.00 → €1.00 at the stubbed rate.
    const r = await recordAiUsage({ kind: "JOB_PREP", queue: "JOB_PREP", itemId: "p1", learnerId: "a1" }, [opus(50_000), { ...opus(25_000), attempt: 2, outcome: "rejected" }], new Date(NOW));
    expect(r.recorded).toBe(2);
    expect(rows.map((x) => [x.kind, x.itemId, x.costMicroUsd, x.outcome])).toEqual([["JOB_PREP", "p1", 1_000_000, "ok"], ["JOB_PREP", "p1", 500_000, "rejected"]]);
    const s = await aiSpend(new Date(NOW));
    expect(s.todayEur).toBeCloseTo(1.5);
    expect(s.monthEur).toBeCloseTo(1.5);
    expect(s.byKind[0]).toMatchObject({ kind: "JOB_PREP", calls: 2 });
    expect(s.byKind[0]!.tokens.output).toBe(75_000);
  });

  it("e-mails the owner once, when the day's spend crosses the alert", async () => {
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "r1", learnerId: null }, [opus(25_000)], new Date(NOW)); // €0.50
    expect(sent).toHaveLength(0);
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "r2", learnerId: null }, [opus(30_000)], new Date(NOW)); // → €1.10
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toMatch(/AI spend passed 1\.00 €/);
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "r3", learnerId: null }, [opus(30_000)], new Date(NOW));
    expect(sent).toHaveLength(1);
  });

  it("pauses when the month reaches the cap; 0 means no cap", async () => {
    expect(await aiPaused(new Date(NOW))).toBe(false);
    await recordAiUsage({ kind: "CREATE", queue: "CV_AI", itemId: "c1", learnerId: null }, [opus(250_000)], new Date(NOW)); // €5
    expect(await aiPaused(new Date(NOW))).toBe(true);
    settings = { ...settings, aiMonthlyCapEur: 0 };
    expect(await aiPaused(new Date(NOW))).toBe(false);
  });

  it("last month's spend does not count this month", async () => {
    rows.push({ kind: "JOB_PREP", createdAt: new Date("2026-11-30T12:00:00Z"), costMicroUsd: 9_000_000, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });
    expect((await aiSpend(new Date(NOW))).monthEur).toBe(0);
    expect(await aiPaused(new Date(NOW))).toBe(false);
  });
});
