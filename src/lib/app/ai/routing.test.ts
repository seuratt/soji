import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimOpen, itemProviders, LEGACY_OFFER, parseClaimOffer } from "./routing";
import { consentDecision, consentProviders, hasJobPrepConsent, JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";

/** Codex provider (Pedro, 2026-12-08) · consent versions, the claim offer, the € cap, without a database. */
const at = new Date("2026-12-01T10:00:00Z");
const OLD = { jobPrepConsentAt: at, jobPrepConsentVersion: "2026-11-30" };
const NEW = { jobPrepConsentAt: at, jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION };

describe("consent versions", () => {
  it("the current text names Anthropic and OpenAI; the old one Anthropic only; none or withdrawn allows nothing", () => {
    expect(JOB_PREP_CONSENT_VERSION).toBe("2026-12-08");
    expect(consentProviders(NEW)).toEqual(["codex", "anthropic"]);
    expect(consentProviders(OLD)).toEqual(["anthropic"]);
    expect(consentProviders(null)).toEqual([]);
    expect(consentProviders({ jobPrepConsentAt: null, jobPrepConsentVersion: null })).toEqual([]);
    expect(consentProviders({ jobPrepConsentAt: at, jobPrepConsentVersion: "1999-01-01" })).toEqual([]);
  });
  it("an account on the old text must agree again at its next preparation (shown the new text); the stored row is not rewritten", () => {
    const stored = { ...OLD };
    expect(hasJobPrepConsent(stored)).toBe(false);
    expect(consentDecision(stored, false)).toBe("refuse");
    expect(consentDecision(stored, true)).toBe("store");
    expect(consentDecision(NEW, false)).toBe("ok");
    expect(stored).toEqual(OLD);
  });
});

describe("claim offer and per-item providers", () => {
  it("a worker that says nothing is the Claude-only worker from before", () => {
    expect(parseClaimOffer({ limit: 1 })).toEqual(LEGACY_OFFER);
    expect(parseClaimOffer(null)).toEqual(LEGACY_OFFER);
    expect(parseClaimOffer({ providers: ["codex", "openai", "anthropic", 3], holdCodex: true })).toEqual({ providers: ["codex", "anthropic"], holdCodex: true });
    expect(parseClaimOffer({ providers: [] })).toEqual({ providers: [], holdCodex: false });
  });
  it("old consent → the Claude API only, even from a Codex worker; new consent → Codex first", () => {
    const both = { providers: ["codex", "anthropic"] as const, holdCodex: false };
    expect(itemProviders(["anthropic"], { ...both, providers: [...both.providers] }, false)).toEqual(["anthropic"]);
    expect(itemProviders(["codex", "anthropic"], { ...both, providers: [...both.providers] }, false)).toEqual(["codex", "anthropic"]);
    // A Codex-only worker cannot run an old-consent item: it stays queued.
    expect(itemProviders(["anthropic"], { providers: ["codex"], holdCodex: false }, false)).toEqual([]);
    // Codex paused for a limit: the worker offers the Claude API; new-consent items may go there.
    expect(itemProviders(["codex", "anthropic"], { providers: ["anthropic"], holdCodex: false }, false)).toEqual(["anthropic"]);
  });
  it("holdCodex (expired login, missing binary, failed check): items Codex may run stay queued; old-consent items still go", () => {
    const hold = { providers: ["anthropic" as const], holdCodex: true };
    expect(itemProviders(["codex", "anthropic"], hold, false)).toEqual([]);
    expect(itemProviders(["anthropic"], hold, false)).toEqual(["anthropic"]);
  });
  it("€ cap: only Claude-billed calls stop; Codex keeps working", () => {
    const both = { providers: ["codex" as const, "anthropic" as const], holdCodex: false };
    expect(itemProviders(["codex", "anthropic"], both, true)).toEqual(["codex"]);
    expect(itemProviders(["anthropic"], both, true)).toEqual([]);
    expect(claimOpen(both, true)).toBe(true);
    expect(claimOpen(LEGACY_OFFER, true)).toBe(false);
    expect(claimOpen(LEGACY_OFFER, false)).toBe(true);
    expect(claimOpen({ providers: [], holdCodex: true }, false)).toBe(false);
  });
});

// The request pause under the cap: refused only when no Codex-capable worker claimed in the last 10 minutes.
const store = new Map<string, string>();
let settings = { aiMonthlyCapEur: 1, aiExecutor: "worker" };
vi.mock("@/lib/prisma", () => ({
  prisma: {
    appSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => (store.has(where.key) ? { key: where.key, value: store.get(where.key)! } : null),
      create: async ({ data }: { data: { key: string; value: string } }) => (store.set(data.key, data.value), data),
      updateMany: async ({ where, data }: { where: { key: string; value: { lt: string } }; data: { value: string } }) => {
        const v = store.get(where.key);
        if (v !== undefined && v < where.value.lt) return store.set(where.key, data.value), { count: 1 };
        return { count: 0 };
      },
    },
  },
}));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => settings }));
// 2 € of Claude spend this month (in micro-USD), well above the 1 € cap.
const row = { kind: "JOB_PREP", _sum: { costMicroUsd: 5_000_000, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, _count: { _all: 1 } };
vi.mock("@/lib/app/db", () => ({ appDb: () => ({ aiUsage: { groupBy: async () => [row] } }), usingAppPostgres: () => false }));

describe("new requests under the € cap", () => {
  beforeEach(() => {
    store.clear();
    settings = { aiMonthlyCapEur: 1, aiExecutor: "worker" };
  });
  it("cap reached and no Codex worker seen → paused; a Codex worker claimed recently → taken; stale marker → paused", async () => {
    const cost = await import("./cost");
    const now = new Date("2026-12-08T12:00:00Z");
    expect(await cost.aiPaused(now)).toBe(true);
    expect(await cost.aiRequestsPaused(now)).toBe(true);
    await cost.noteCodexWorker(now);
    expect(await cost.aiRequestsPaused(new Date(now.getTime() + 5 * 60_000))).toBe(false);
    expect(await cost.aiRequestsPaused(new Date(now.getTime() + 11 * 60_000))).toBe(true);
    // The marker moves at most once a minute.
    await cost.noteCodexWorker(new Date(now.getTime() + 30_000));
    expect(store.get(cost.CODEX_SEEN_KEY)).toBe(now.toISOString());
    await cost.noteCodexWorker(new Date(now.getTime() + 90_000));
    expect(store.get(cost.CODEX_SEEN_KEY)).toBe(new Date(now.getTime() + 90_000).toISOString());
  });
  it("in 'app' executor mode (Claude only) the cap alone decides; under the cap nothing is paused", async () => {
    const cost = await import("./cost");
    const now = new Date("2026-12-08T12:00:00Z");
    await cost.noteCodexWorker(now);
    settings = { aiMonthlyCapEur: 1, aiExecutor: "app" };
    expect(await cost.aiRequestsPaused(now)).toBe(true);
    settings = { aiMonthlyCapEur: 0, aiExecutor: "worker" };
    expect(await cost.aiRequestsPaused(now)).toBe(false);
  });
});

describe("CV AI consent", () => {
  it("CREATE follows the job-preparation consent; REVIEW/LANGUAGE (own consent, no provider named) go to Codex only with the new text", async () => {
    const { cvAiConsentProviders } = await import("@/lib/app/cv-ai/service");
    expect(cvAiConsentProviders("CREATE", NEW)).toEqual(["codex", "anthropic"]);
    expect(cvAiConsentProviders("CREATE", OLD)).toEqual(["anthropic"]);
    expect(cvAiConsentProviders("CREATE", null)).toEqual([]);
    for (const k of ["REVIEW", "LANGUAGE"]) {
      expect(cvAiConsentProviders(k, NEW)).toEqual(["codex", "anthropic"]);
      expect(cvAiConsentProviders(k, OLD)).toEqual(["anthropic"]);
      expect(cvAiConsentProviders(k, null)).toEqual(["anthropic"]);
    }
  });
});
