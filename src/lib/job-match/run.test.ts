import { describe, expect, it, vi } from "vitest";
import { runMatch, type MatchDeps } from "./run";
import { CV } from "./fixtures";
import { TimeoutError, withTimeout } from "./server";
import type { CardJob, PoolJob } from "./score";

const job: CardJob = { title: "Accounting Expert", description: "Accounting reconciliations audit accounting reconciliations forecasting forecasting.", location: "Worldwide", remote: true, categories: ["finance-accounting"], languages: [], officeCodes: [] };
const pj = (i: number): PoolJob => ({ key: `ai:a-${i}`, id: String(i), company: "Mercor", location: "Worldwide", remote: true, contractType: "CONTRACT", salaryMin: null, salaryMax: null, categories: ["finance-accounting"], languages: [], translation: { title: "Accounting Expert" }, enTitle: "Accounting Expert" });
const input = { text: CV, country: "PT", section: "ai" as const, slug: "a-0" };

describe("runMatch", () => {
  it("returns the %, reasons, gaps and the count without this role", async () => {
    const deps: MatchDeps = { loadJob: async () => job, pool: async () => [pj(0), pj(1), pj(2)] };
    const r = await runMatch(input, deps);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.percent).toBeGreaterThan(0);
    expect(r.more).toEqual({ n: 2, capped: false });
    expect(r.reasons.length).toBeGreaterThan(0);
    expect(r.blocked).toBe(false);
  });

  it("marks a role the visitor cannot apply to as blocked", async () => {
    const r = await runMatch(input, { loadJob: async () => ({ ...job, location: "United States" }), pool: async () => [] });
    expect(r).toMatchObject({ ok: true, blocked: true });
  });

  it("degrades to no number when the pool is unavailable or times out", async () => {
    const r1 = await runMatch(input, { loadJob: async () => job, pool: async () => null });
    expect(r1).toMatchObject({ ok: true, more: null });
    const r2 = await runMatch(input, { loadJob: async () => job, pool: () => Promise.reject(new TimeoutError("timeout")) });
    expect(r2).toMatchObject({ ok: true, more: null });
  });

  it("says unavailable when the role cannot be read (world store down) and short for a tiny CV", async () => {
    expect(await runMatch(input, { loadJob: () => Promise.reject(new Error("Can't reach database server")), pool: async () => [] })).toEqual({ ok: false, error: "unavailable" });
    expect(await runMatch(input, { loadJob: async () => null, pool: async () => [] })).toEqual({ ok: false, error: "unavailable" });
    const pool = vi.fn(async () => []);
    expect(await runMatch({ ...input, text: "Too short" }, { loadJob: async () => job, pool })).toEqual({ ok: false, error: "short" });
    expect(pool).not.toHaveBeenCalled();
  });
});

describe("withTimeout", () => {
  it("rejects after the budget and passes a fast answer through", async () => {
    await expect(withTimeout(new Promise(() => {}), 20)).rejects.toBeInstanceOf(TimeoutError);
    await expect(withTimeout(Promise.resolve(3), 20)).resolves.toBe(3);
  });
});
