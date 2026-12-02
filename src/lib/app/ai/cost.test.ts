import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory AiUsage table, settings and mail: no database, no e-mail leaves the test.
const rows: { kind: string; createdAt: Date; costMicroUsd: number; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; [k: string]: unknown }[] = [];
const sent: { to: string; subject: string }[] = [];
let settings = { aiDailyAlertEur: 1, aiMonthlyCapEur: 5, jobPrepEnabled: true, cvAiEnabled: true };
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    aiUsage: {
      groupBy: async ({ where }: { where: { createdAt: { gte: Date } } }) => {
        const by = new Map<string, typeof rows>();
        for (const r of rows.filter((r) => r.createdAt >= where.createdAt.gte)) by.set(r.kind, [...(by.get(r.kind) ?? []), r]);
        const sum = (rs: typeof rows, k: "costMicroUsd" | "inputTokens" | "outputTokens" | "cacheReadTokens" | "cacheWriteTokens") => rs.reduce((n, r) => n + r[k], 0);
        return [...by].map(([kind, rs]) => ({
          kind,
          _count: { _all: rs.length },
          _sum: { costMicroUsd: sum(rs, "costMicroUsd"), inputTokens: sum(rs, "inputTokens"), outputTokens: sum(rs, "outputTokens"), cacheReadTokens: sum(rs, "cacheReadTokens"), cacheWriteTokens: sum(rs, "cacheWriteTokens") },
        }));
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (data.callKey && rows.some((r) => r.callKey === data.callKey)) throw Object.assign(new Error("unique"), { code: "P2002" });
        rows.push({ ...(data as Record<string, never>), createdAt: new Date(NOW) } as (typeof rows)[number]);
        return data;
      },
    },
  }),
}));
// AppSetting rows (the once-a-day alert marker).
const kv = new Map<string, string>();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    appSetting: {
      updateMany: async ({ where, data }: { where: { key: string; NOT: { value: string } }; data: { value: string } }) => {
        if (kv.has(where.key) && kv.get(where.key) !== where.NOT.value) return (kv.set(where.key, data.value), { count: 1 });
        return { count: 0 };
      },
      findUnique: async ({ where }: { where: { key: string } }) => (kv.has(where.key) ? { key: where.key, value: kv.get(where.key) } : null),
      deleteMany: async ({ where }: { where: { key: string; value: string } }) => (kv.get(where.key) === where.value ? (kv.delete(where.key), { count: 1 }) : { count: 0 }),
      create: async ({ data }: { data: { key: string; value: string } }) => {
        if (kv.has(data.key)) throw new Error("unique");
        kv.set(data.key, data.value);
        return data;
      },
    },
  },
}));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => settings }));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: async (m: { to: string; subject: string }) => (sent.push(m), { ok: true, provider: "dev" }) }));

const NOW = "2026-12-02T12:00:00Z";
import { aiPaused, aiSpend, capReached, crossesAlert, parseWorkerUsage, recordAiUsage } from "./cost";

const opus = (n: number) => ({ model: "claude-opus-5-5", attempt: 1, outcome: "ok" as const, inputTokens: 0, outputTokens: n, cacheReadTokens: 0, cacheWriteTokens: 0 });

describe("AI cost (APP-559)", () => {
  beforeEach(() => {
    rows.length = 0;
    kv.clear();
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

  it("M4: the alert is sent at most once per Lisbon day, also when calls are recorded at the same moment", async () => {
    await Promise.all([1, 2, 3].map((i) => recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: `x${i}`, learnerId: null }, [opus(60_000)], new Date(NOW))));
    expect(sent).toHaveLength(1);
    // Next day, the spend of that day crosses again: one more.
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "y", learnerId: null }, [opus(60_000)], new Date("2026-12-03T12:00:00Z"));
    rows.forEach((r) => (r.createdAt = new Date("2026-12-03T12:00:00Z")));
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "z", learnerId: null }, [opus(1)], new Date("2026-12-03T12:00:00Z"));
    expect(sent).toHaveLength(2);
  });

  it("M5: Lisbon day bounds in summer time (UTC+1) and winter (UTC+0)", async () => {
    const { lisbonDayStart } = await import("./cost");
    expect(lisbonDayStart("2026-07-15").toISOString()).toBe("2026-07-14T23:00:00.000Z");
    expect(lisbonDayStart("2026-12-02").toISOString()).toBe("2026-12-02T00:00:00.000Z");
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

  it("R2-M2 / R3-I2: a usage report sent twice (same claim token, same call) is stored once; another claim is not a duplicate", async () => {
    const item = { kind: "REVIEW" as const, queue: "CV_AI" as const, itemId: "dup", learnerId: null };
    const calls = [{ ...opus(100), call: 0 }, { ...opus(200), call: 1 }];
    expect((await recordAiUsage(item, calls, new Date(NOW), "tokA")).recorded).toBe(2);
    expect((await recordAiUsage(item, calls, new Date(NOW), "tokA")).recorded).toBe(0);
    // The item came back to the queue and was claimed again: new token, its call 0 is a new call.
    expect((await recordAiUsage(item, [{ ...opus(100), call: 0 }], new Date(NOW), "tokB")).recorded).toBe(1);
    expect(rows.filter((r) => r.itemId === "dup").map((r) => r.callKey)).toEqual(["tokA:0", "tokA:1", "tokB:0"]);
  });

  it("R2-M5: when the alert e-mail fails, the day is given back and the next call today tries again", async () => {
    const mail = await import("@/lib/mail/transactional");
    const spy = vi.spyOn(mail, "sendTransactional").mockResolvedValueOnce({ ok: false, provider: "dev" } as never);
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "a1", learnerId: null }, [opus(60_000)], new Date(NOW));
    expect(kv.get("ai_daily_alert_sent_day")).toBeUndefined();
    await recordAiUsage({ kind: "REVIEW", queue: "CV_AI", itemId: "a2", learnerId: null }, [opus(1)], new Date(NOW));
    expect(sent).toHaveLength(1);
    expect(kv.get("ai_daily_alert_sent_day")).toBe("2026-12-02");
    spy.mockRestore();
  });
});
