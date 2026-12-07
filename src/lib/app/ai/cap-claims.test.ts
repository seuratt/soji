import { describe, expect, it, vi } from "vitest";

// APP-559: with the monthly cap reached, both queues hand the worker nothing and new requests are refused before anything
// is stored (so no allowance is used). The database must not even be touched.
const touched: string[] = [];
const db = new Proxy({}, { get: (_t, model: string) => (model === "$queryRaw" ? async () => (touched.push("$queryRaw"), []) : new Proxy({}, { get: (_u, op: string) => async () => (touched.push(`${model}.${op}`), []) })) });
vi.mock("@/lib/app/db", () => ({ appDb: () => db, usingAppPostgres: () => false, appJobReader: () => db }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => ({ jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 1, aiDailyAlertEur: 1, gamificationChestReward: false }) }));
vi.mock("@/lib/app/ai/cost", async (orig) => ({ ...(await orig<typeof import("./cost")>()), aiPaused: async () => true, aiRequestsPaused: async () => true, noteCodexWorker: async () => undefined }));

import { claimJobPreps, requestJobPrep } from "@/lib/app/job-prep/service";
import { claim, createCvFromAnswers, createRequest } from "@/lib/app/cv-ai/service";

describe("monthly AI cap (APP-559)", () => {
  it("claims return nothing (a Claude-only worker, old or new)", async () => {
    expect(await claimJobPreps(3)).toEqual([]);
    expect(await claim(3, new Date())).toEqual([]);
    expect(await claimJobPreps(3, new Date(), { providers: ["anthropic"], holdCodex: false })).toEqual([]);
    expect(await claim(3, new Date(), { providers: ["anthropic"], holdCodex: true })).toEqual([]);
    expect(touched).toEqual([]);
  });
  it("Codex provider: a worker that offers Codex still claims under the cap (the cap stops only Claude-billed calls)", async () => {
    touched.length = 0;
    expect(await claimJobPreps(3, new Date(), { providers: ["codex", "anthropic"], holdCodex: false })).toEqual([]);
    expect(touched.some((t) => t.startsWith("jobPrep."))).toBe(true);
    touched.length = 0;
    expect(await claim(3, new Date(), { providers: ["codex"], holdCodex: false })).toEqual([]);
    expect(touched.some((t) => t.startsWith("aiCvRequest."))).toBe(true);
    touched.length = 0;
  });
  it("new requests get 'paused' (the honest message) and nothing is written", async () => {
    touched.length = 0;
    const ent = { paid: true, trialLimited: false } as never;
    expect(await requestJobPrep({ id: "a", locale: "pt" }, ent, { jobRef: "x" }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(await createRequest({ id: "a" }, { versionId: "v", kind: "REVIEW" }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(await createCvFromAnswers({ id: "a", locale: "pt" }, { paid: true, trialLimited: false, readOnly: false }, { targetRole: "x", answers: [] }, new Date())).toEqual({ ok: false, error: "paused" });
    // R2-m3 · the pause is per account, so the account's consent is READ first; nothing is written.
    expect(touched.filter((t) => t !== "academyLearner.findUnique")).toEqual([]);
  });
  it("the paused message exists in every App language and says the allowance is not used", async () => {
    const { JOBPREP_COPY } = await import("@/lib/app/copy-jobprep");
    const { CV_COPY } = await import("@/lib/app/copy-cv");
    expect(JOBPREP_COPY.pt.errors.paused).toBe("A IA está em pausa até ao início do próximo mês (ou até o limite ser revisto); não gasta o teu limite.");
    for (const l of ["en", "pt", "es"] as const) {
      expect(JOBPREP_COPY[l].errors.paused.length).toBeGreaterThan(10);
      expect(CV_COPY[l].ai.errors.paused).toBe(JOBPREP_COPY[l].errors.paused);
    }
  });
});

describe("one executor for job preparations (APP-559 I3)", () => {
  it("in 'app' mode the claim endpoint hands out no job preparation", async () => {
    vi.resetModules();
    vi.doMock("@/lib/app/settings", () => ({ getAppSettings: async () => ({ jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 0, aiDailyAlertEur: 0, aiExecutor: "app" }) }));
    vi.doMock("@/lib/app/ai/cost", async (orig) => ({ ...(await orig<typeof import("./cost")>()), aiPaused: async () => false }));
    touched.length = 0;
    const svc = await import("@/lib/app/job-prep/service");
    expect(await svc.claimJobPreps(3)).toEqual([]);
    expect(touched).toEqual([]);
  });
  it("in 'worker' mode (default) the in-app executor never runs, even with a key on the host", async () => {
    vi.resetModules();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-not-a-key");
    vi.doMock("@/lib/app/settings", () => ({ getAppSettings: async () => ({ jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 0, aiDailyAlertEur: 0, aiExecutor: "worker" }) }));
    touched.length = 0;
    const svc = await import("@/lib/app/job-prep/service");
    expect(await svc.runJobPrep("p1")).toBe("skipped");
    expect(await svc.runQueuedJobPreps()).toEqual({ ran: 0, note: "worker" });
    expect(touched).toEqual([]);
    vi.unstubAllEnvs();
  });
});

describe("in-app executor lease (APP-556 round 2, R2-I2)", () => {
  it("outlasts the worst-case in-app call (timeout × attempts) with a margin", async () => {
    vi.resetModules();
    const { LEASE_MS } = await import("@/lib/app/job-prep/service");
    const { IN_APP_WORST_CALL_MS } = await import("@/lib/app/job-prep/ai");
    expect(IN_APP_WORST_CALL_MS).toBe(12 * 60_000);
    expect(LEASE_MS).toBeGreaterThan(IN_APP_WORST_CALL_MS);
  });
});
