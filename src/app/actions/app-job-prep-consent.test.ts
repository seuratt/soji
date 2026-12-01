import { beforeEach, describe, expect, it, vi } from "vitest";
import { consentDecision, hasJobPrepConsent, JOB_PREP_CONSENT_VERSION } from "@/lib/app/job-prep/core";

/** APP-552 · AI consent once per account (Pedro 30/11): the server refuses any preparation without a stored or ticked consent. */
const { state, requestJobPrep, update } = vi.hoisted(() => {
  const state = { consent: null as null | { jobPrepConsentAt: Date | null; jobPrepConsentVersion: string | null } };
  return {
    state,
    requestJobPrep: vi.fn(async () => ({ ok: true as const, id: "p1", existing: true })),
    update: vi.fn(async ({ data }: { data: { jobPrepConsentAt: Date | null; jobPrepConsentVersion: string | null } }) => {
      state.consent = data;
      return {};
    }),
  };
});
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: vi.fn(async () => ({ jobPrepEnabled: true })) }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: vi.fn(async () => ({ account: { id: "acc1", locale: "pt" }, ent: { paid: true, readOnly: false } })),
}));
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({ academyLearner: { findUnique: vi.fn(async () => state.consent), update } }),
}));
vi.mock("@/lib/app/job-prep/service", () => ({
  requestJobPrep,
  runJobPrep: vi.fn(),
  jobPrepFor: vi.fn(),
  jobPrepUsage: vi.fn(),
  prepSourceVersions: vi.fn(),
}));

import { prepareForJob, withdrawJobPrepConsent } from "./app-job-prep";

beforeEach(() => {
  state.consent = null;
  requestJobPrep.mockClear();
  update.mockClear();
});

describe("consentDecision", () => {
  it("stored current text → ok; ticked → store; neither, or an older text not ticked → refuse", () => {
    const now = new Date();
    expect(consentDecision({ jobPrepConsentAt: now, jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION }, false)).toBe("ok");
    expect(consentDecision(null, true)).toBe("store");
    expect(consentDecision(null, false)).toBe("refuse");
    expect(consentDecision({ jobPrepConsentAt: now, jobPrepConsentVersion: "2020-01-01" }, false)).toBe("refuse");
    expect(hasJobPrepConsent({ jobPrepConsentAt: null, jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION })).toBe(false);
  });
});

describe("prepareForJob enforces the consent", () => {
  it("a crafted request without consent is refused and nothing is queued", async () => {
    const r = await prepareForJob({ jobRef: "mercor-x", consent: false });
    expect(r).toEqual({ ok: false, error: "consent" });
    expect(requestJobPrep).not.toHaveBeenCalled();
    // a non-boolean "consent" does not count either
    expect(await prepareForJob({ jobRef: "mercor-x", consent: "yes" as unknown as boolean })).toEqual({ ok: false, error: "consent" });
  });
  it("the first ticked request stores the consent with the text version; later ones need no box", async () => {
    expect((await prepareForJob({ jobRef: "mercor-x", consent: true })).ok).toBe(true);
    expect(state.consent?.jobPrepConsentVersion).toBe(JOB_PREP_CONSENT_VERSION);
    expect(state.consent?.jobPrepConsentAt).toBeInstanceOf(Date);
    expect((await prepareForJob({ jobRef: "mercor-y", consent: false })).ok).toBe(true);
    expect(requestJobPrep).toHaveBeenCalledTimes(2);
  });
  it("after withdrawing, the next request asks again", async () => {
    state.consent = { jobPrepConsentAt: new Date(), jobPrepConsentVersion: JOB_PREP_CONSENT_VERSION };
    expect((await withdrawJobPrepConsent()).ok).toBe(true);
    expect(await prepareForJob({ jobRef: "mercor-x", consent: false })).toEqual({ ok: false, error: "consent" });
  });
  it("a new consent text version asks again", async () => {
    state.consent = { jobPrepConsentAt: new Date(), jobPrepConsentVersion: "2026-01-01" };
    expect(await prepareForJob({ jobRef: "mercor-x", consent: false })).toEqual({ ok: false, error: "consent" });
  });
});
