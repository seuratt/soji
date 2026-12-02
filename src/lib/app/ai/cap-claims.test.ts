import { describe, expect, it, vi } from "vitest";

// APP-559: with the monthly cap reached, both queues hand the worker nothing and new requests are refused before anything
// is stored (so no allowance is used). The database must not even be touched.
const touched: string[] = [];
const db = new Proxy({}, { get: (_t, model: string) => new Proxy({}, { get: (_u, op: string) => async () => (touched.push(`${model}.${op}`), []) }) });
vi.mock("@/lib/app/db", () => ({ appDb: () => db, usingAppPostgres: () => false, appJobReader: () => db }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => ({ jobPrepEnabled: true, cvAiEnabled: true, aiMonthlyCapEur: 1, aiDailyAlertEur: 1, gamificationChestReward: false }) }));
vi.mock("@/lib/app/ai/cost", async (orig) => ({ ...(await orig<typeof import("./cost")>()), aiPaused: async () => true }));

import { claimJobPreps, requestJobPrep } from "@/lib/app/job-prep/service";
import { claim, createCvFromAnswers, createRequest } from "@/lib/app/cv-ai/service";

describe("monthly AI cap (APP-559)", () => {
  it("claims return nothing", async () => {
    expect(await claimJobPreps(3)).toEqual([]);
    expect(await claim(3, new Date())).toEqual([]);
    expect(touched).toEqual([]);
  });
  it("new requests get 'paused' (the honest message) and nothing is written", async () => {
    const ent = { paid: true, trialLimited: false } as never;
    expect(await requestJobPrep({ id: "a", locale: "pt" }, ent, { jobRef: "x" }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(await createRequest({ id: "a" }, { versionId: "v", kind: "REVIEW" }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(await createCvFromAnswers({ id: "a", locale: "pt" }, { targetRole: "x", answers: [] }, new Date())).toEqual({ ok: false, error: "paused" });
    expect(touched).toEqual([]);
  });
  it("the paused message exists in every App language and says the allowance is not used", async () => {
    const { JOBPREP_COPY } = await import("@/lib/app/copy-jobprep");
    const { CV_COPY } = await import("@/lib/app/copy-cv");
    expect(JOBPREP_COPY.pt.errors.paused).toBe("A IA está em pausa por hoje; não gasta o teu limite.");
    for (const l of ["en", "pt", "es"] as const) {
      expect(JOBPREP_COPY[l].errors.paused.length).toBeGreaterThan(10);
      expect(CV_COPY[l].ai.errors.paused).toBe(JOBPREP_COPY[l].errors.paused);
    }
  });
});
