import { beforeEach, describe, expect, it, vi } from "vitest";
import { claimOpen, freeRetryAfter, itemProviders, leaseExpiry, LEGACY_OFFER, MAX_FREE_RETRIES, parseClaimOffer } from "./routing";
import { consentDecision, consentProviders, CV_AI_CONSENT_LEGACY, CV_AI_CONSENT_V2, currentCvAiConsentVersion, cvConsentShownIsCurrent, cvAiConsentData, cvAiConsentProviders, cvRequestProviders, hasCvAiConsent, hasJobPrepConsent, JOB_PREP_CONSENT_V2, requestProviders } from "@/lib/app/job-prep/core";

/** Codex provider (Pedro, 2026-12-08) · consent versions, the claim offer, the € cap, without a database. */
const at = new Date("2026-12-01T10:00:00Z");
const OLD = { jobPrepConsentAt: at, jobPrepConsentVersion: "2026-11-30" };
const NEW = { jobPrepConsentAt: at, jobPrepConsentVersion: JOB_PREP_CONSENT_V2 };

describe("consent versions (switch ai_codex_consent ON)", () => {
  it("the new text names Anthropic and OpenAI; the old one Anthropic only; none or withdrawn allows nothing", () => {
    expect(JOB_PREP_CONSENT_V2).toBe("2026-12-08");
    expect(consentProviders(NEW, true)).toEqual(["codex", "anthropic"]);
    expect(consentProviders(OLD, true)).toEqual(["anthropic"]);
    expect(consentProviders(null, true)).toEqual([]);
    expect(consentProviders({ jobPrepConsentAt: null, jobPrepConsentVersion: null }, true)).toEqual([]);
    expect(consentProviders({ jobPrepConsentAt: at, jobPrepConsentVersion: "1999-01-01" }, true)).toEqual([]);
  });
  it("an account on the old text must agree again at its next preparation (shown the new text); the stored row is not rewritten", () => {
    const stored = { ...OLD };
    expect(hasJobPrepConsent(stored, true)).toBe(false);
    expect(consentDecision(stored, null, true)).toBe("refuse");
    expect(consentDecision(stored, JOB_PREP_CONSENT_V2, true)).toBe("store");
    expect(consentDecision(stored, true, true)).toBe("refuse"); // R4-M1 · a bare true never stores
    expect(consentDecision(NEW, null, true)).toBe("ok");
    expect(stored).toEqual(OLD);
  });
});

describe("consent versions (switch ai_codex_consent OFF = production)", () => {
  it("every item is Claude-only, whatever text it holds; the production text is enough for a new request", () => {
    expect(consentProviders(NEW, false)).toEqual(["anthropic"]);
    expect(consentProviders(OLD, false)).toEqual(["anthropic"]);
    expect(consentProviders(null, false)).toEqual([]);
    expect(hasJobPrepConsent(OLD, false)).toBe(true);
    expect(hasJobPrepConsent(NEW, false)).toBe(true);
    expect(consentDecision(OLD, null, false)).toBe("ok");
    // A Codex worker gets nothing to run on Codex: the items only allow the Claude API.
    expect(itemProviders(consentProviders(NEW, false), { providers: ["codex"], holdCodex: false }, false)).toEqual([]);
    expect(requestProviders(NEW, false)).toEqual(["anthropic"]);
    expect(cvRequestProviders(false)).toEqual(["anthropic"]);
  });
});

describe("R2-m1: back-off after a free return", () => {
  it("1 min, doubling per free retry, at most 1 h", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    const wait = (n: number) => freeRetryAfter(now, n).getTime() - now.getTime();
    expect(wait(0)).toBe(60_000);
    expect(wait(1)).toBe(120_000);
    expect(wait(3)).toBe(480_000);
    expect(wait(6)).toBe(3_600_000);
    expect(wait(7)).toBe(3_600_000);
    expect(wait(1000)).toBe(3_600_000);
  });
});

describe("claim offer and per-item providers", () => {
  it("a worker that says nothing is the Claude-only worker from before", () => {
    expect(parseClaimOffer({ limit: 1 })).toEqual(LEGACY_OFFER);
    expect(parseClaimOffer(null)).toEqual(LEGACY_OFFER);
    // R4-L2 · a claim that sends providers is provider-aware; one that does not is the old worker (aware: false).
    expect(parseClaimOffer({ providers: ["codex", "openai", "anthropic", 3], holdCodex: true })).toEqual({ providers: ["codex", "anthropic"], holdCodex: true, aware: true });
    expect(parseClaimOffer({ providers: [] })).toEqual({ providers: [], holdCodex: false, aware: true });
    expect(LEGACY_OFFER.aware).toBe(false);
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

describe("new requests under the € cap (R2-m3: per account)", () => {
  beforeEach(() => {
    store.clear();
    settings = { aiMonthlyCapEur: 1, aiExecutor: "worker" };
  });
  const BOTH = ["codex", "anthropic"] as const;
  it("cap reached and no Codex worker seen → paused; a Codex worker claimed recently → taken; stale marker → paused", async () => {
    const cost = await import("./cost");
    const now = new Date("2026-12-08T12:00:00Z");
    expect(await cost.aiPaused(now)).toBe(true);
    expect(await cost.aiRequestsPaused(now, BOTH)).toBe(true);
    await cost.noteCodexWorker(now);
    expect(await cost.aiRequestsPaused(new Date(now.getTime() + 5 * 60_000), BOTH)).toBe(false);
    expect(await cost.aiRequestsPaused(new Date(now.getTime() + 11 * 60_000), BOTH)).toBe(true);
    // The marker moves at most once a minute.
    await cost.noteCodexWorker(new Date(now.getTime() + 30_000));
    expect(store.get(cost.CODEX_SEEN_KEY)).toBe(now.toISOString());
    await cost.noteCodexWorker(new Date(now.getTime() + 90_000));
    expect(store.get(cost.CODEX_SEEN_KEY)).toBe(new Date(now.getTime() + 90_000).toISOString());
  });
  it("an account whose consent allows only the Claude API (switch off, older text) is paused by the cap alone", async () => {
    const cost = await import("./cost");
    const now = new Date("2026-12-08T12:00:00Z");
    await cost.noteCodexWorker(now);
    expect(await cost.aiRequestsPaused(now, ["anthropic"])).toBe(true);
    expect(await cost.aiRequestsPaused(now, consentProviders(NEW, false))).toBe(true);
    expect(await cost.aiRequestsPaused(now, consentProviders(NEW, true))).toBe(false);
  });
  it("in 'app' executor mode (Claude only) the cap alone decides; under the cap nothing is paused", async () => {
    const cost = await import("./cost");
    const now = new Date("2026-12-08T12:00:00Z");
    await cost.noteCodexWorker(now);
    settings = { aiMonthlyCapEur: 1, aiExecutor: "app" };
    expect(await cost.aiRequestsPaused(now, BOTH)).toBe(true);
    settings = { aiMonthlyCapEur: 0, aiExecutor: "worker" };
    expect(await cost.aiRequestsPaused(now, ["anthropic"])).toBe(false);
  });
});

describe("CV AI consent (Pedro decision 1)", () => {
  const CV_OLD = { cvAiConsentAt: at, cvAiConsentVersion: null };
  const CV_NEW = { cvAiConsentAt: at, cvAiConsentVersion: CV_AI_CONSENT_V2 };
  it("switch on: REVIEW/LANGUAGE go to Codex ONLY with the new CV-AI text; the job-prep consent no longer counts for them", () => {
    for (const k of ["REVIEW", "LANGUAGE"]) {
      expect(cvAiConsentProviders(k, { ...OLD, ...CV_NEW }, true)).toEqual(["codex", "anthropic"]);
      expect(cvAiConsentProviders(k, { ...NEW, ...CV_OLD }, true)).toEqual(["anthropic"]);
      expect(cvAiConsentProviders(k, { ...NEW, cvAiConsentAt: null, cvAiConsentVersion: null }, true)).toEqual(["anthropic"]);
      expect(cvAiConsentProviders(k, null, true)).toEqual(["anthropic"]);
    }
    // An old CV-AI consent sees the new text next time (not consented for a new request); the new one is.
    expect(hasCvAiConsent(CV_OLD, true)).toBe(false);
    expect(hasCvAiConsent(CV_NEW, true)).toBe(true);
    expect(cvAiConsentData(true, at)).toEqual({ cvAiConsentAt: at, cvAiConsentVersion: CV_AI_CONSENT_V2, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null });
  });
  it("switch off: exactly production: any stored date counts, nothing goes to Codex, no version stored", () => {
    for (const k of ["REVIEW", "LANGUAGE"]) {
      expect(cvAiConsentProviders(k, { ...NEW, ...CV_NEW }, false)).toEqual(["anthropic"]);
      expect(cvAiConsentProviders(k, { ...NEW, ...CV_OLD }, false)).toEqual(["anthropic"]);
    }
    expect(hasCvAiConsent(CV_OLD, false)).toBe(true);
    expect(hasCvAiConsent(CV_NEW, false)).toBe(true);
    expect(hasCvAiConsent({ cvAiConsentAt: null }, false)).toBe(false);
    expect(cvAiConsentData(false, at)).toEqual({ cvAiConsentAt: at, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null });
  });
  it("CREATE follows the job-preparation consent in both states", () => {
    expect(cvAiConsentProviders("CREATE", { ...NEW, ...CV_OLD }, true)).toEqual(["codex", "anthropic"]);
    expect(cvAiConsentProviders("CREATE", { ...OLD, ...CV_NEW }, true)).toEqual(["anthropic"]);
    expect(cvAiConsentProviders("CREATE", { ...NEW, ...CV_NEW }, false)).toEqual(["anthropic"]);
    expect(cvAiConsentProviders("CREATE", null, true)).toEqual([]);
  });
});

describe("R4 · consent shown, withdrawal, lease expiry", () => {
  it("M1 · the CV-AI consent is stored only for the text the client showed (both switch states)", () => {
    expect(currentCvAiConsentVersion(false)).toBe(CV_AI_CONSENT_LEGACY);
    expect(currentCvAiConsentVersion(true)).toBe(CV_AI_CONSENT_V2);
    expect(cvConsentShownIsCurrent(CV_AI_CONSENT_LEGACY, false)).toBe(true);
    expect(cvConsentShownIsCurrent(CV_AI_CONSENT_LEGACY, true)).toBe(false); // flipped on after render
    expect(cvConsentShownIsCurrent(CV_AI_CONSENT_V2, false)).toBe(false); // flipped off after render
    expect(cvConsentShownIsCurrent(true, false)).toBe(false);
    expect(cvConsentShownIsCurrent(null, true)).toBe(false);
  });
  it("M2 · a withdrawn CV-AI consent stops queued reviews/translations; a legacy row with no consent is unchanged", () => {
    const withdrawn = { jobPrepConsentAt: null, jobPrepConsentVersion: null, cvAiConsentAt: null, cvAiConsentVersion: null, cvAiConsentPrevAt: new Date() };
    for (const on of [false, true]) {
      expect(cvAiConsentProviders("REVIEW", withdrawn, on)).toEqual([]);
      expect(cvAiConsentProviders("LANGUAGE", withdrawn, on)).toEqual([]);
      expect(cvAiConsentProviders("REVIEW", { ...withdrawn, cvAiConsentPrevAt: null }, on)).toEqual(["anthropic"]);
    }
  });
  it("L2 · a lost lease is free only on a provider-aware claim; an old worker's item behaves as in production", () => {
    expect(leaseExpiry({ providerAware: true, freeRetries: 0, attempts: 2 }, 3)).toBe("free");
    expect(leaseExpiry({ providerAware: true, freeRetries: MAX_FREE_RETRIES, attempts: 0 }, 3)).toBe("requeue");
    expect(leaseExpiry({ providerAware: false, freeRetries: 0, attempts: 0 }, 3)).toBe("requeue");
    expect(leaseExpiry({ providerAware: false, freeRetries: 0, attempts: 2 }, 3)).toBe("fail");
    expect(leaseExpiry({ providerAware: null, freeRetries: null, attempts: 1 }, 3)).toBe("requeue");
    // R5 · a paid call (Claude fallback or Haiku verifier) in this claim: the lost lease counts, as in production.
    expect(leaseExpiry({ providerAware: true, freeRetries: 0, attempts: 0 }, 3, true)).toBe("requeue");
    expect(leaseExpiry({ providerAware: true, freeRetries: 0, attempts: 2 }, 3, true)).toBe("fail");
  });
});
