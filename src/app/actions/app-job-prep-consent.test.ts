import { beforeEach, describe, expect, it, vi } from "vitest";
import { consentDecision, consentProviders, hasJobPrepConsent, JOB_PREP_CONSENT_V1, JOB_PREP_CONSENT_V2, requestProviders } from "@/lib/app/job-prep/core";

/**
 * APP-552 · AI consent once per account (Pedro 30/11): the server refuses any preparation without a stored or ticked consent.
 * Codex provider (Pedro, 2026-12-08) · which text is current depends on the admin switch "ai_codex_consent": both states.
 * R2-i1 · "Desfazer" puts back only the consent the server kept at withdrawal.
 */
type Row = { jobPrepConsentAt: Date | null; jobPrepConsentVersion: string | null; jobPrepConsentPrevAt: Date | null; jobPrepConsentPrevVersion: string | null };
const { state, requestJobPrep, update, updateMany } = vi.hoisted(() => {
  const state = { row: null as null | Row, codexOn: false };
  const apply = (data: Partial<Row>) => {
    state.row = { jobPrepConsentAt: null, jobPrepConsentVersion: null, jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null, ...(state.row ?? {}), ...data };
  };
  return {
    state,
    requestJobPrep: vi.fn(async () => ({ ok: true as const, id: "p1", existing: true })),
    update: vi.fn(async ({ data }: { data: Partial<Row> }) => (apply(data), {})),
    updateMany: vi.fn(async ({ where, data }: { where: { jobPrepConsentAt: null; jobPrepConsentPrevAt: Date }; data: Partial<Row> }) => {
      if (state.row?.jobPrepConsentAt !== where.jobPrepConsentAt || state.row?.jobPrepConsentPrevAt?.getTime() !== where.jobPrepConsentPrevAt.getTime()) return { count: 0 };
      apply(data);
      return { count: 1 };
    }),
  };
});
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: vi.fn(async () => ({ jobPrepEnabled: true, aiCodexConsent: state.codexOn })) }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: vi.fn(async () => ({ account: { id: "acc1", locale: "pt" }, ent: { paid: true, readOnly: false } })),
}));
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({ academyLearner: { findUnique: vi.fn(async () => state.row), update, updateMany } }),
}));
vi.mock("@/lib/app/job-prep/service", () => ({
  requestJobPrep,
  runJobPrep: vi.fn(),
  jobPrepFor: vi.fn(),
  jobPrepUsage: vi.fn(),
  prepSourceVersions: vi.fn(),
}));

import { prepareForJob, restoreJobPrepConsent, withdrawJobPrepConsent } from "./app-job-prep";

const at = (v: string | null, d = new Date("2026-12-01T10:00:00Z")) => ({ jobPrepConsentAt: d, jobPrepConsentVersion: v });

beforeEach(() => {
  state.row = null;
  state.codexOn = false;
  requestJobPrep.mockClear();
  update.mockClear();
  updateMany.mockClear();
});

describe("consent helpers, switch off (production) and on", () => {
  it("off: the 2026-11-30 text is current; a 2026-12-08 consent also counts; every consent is Claude-only", () => {
    expect(consentDecision(at(JOB_PREP_CONSENT_V1), null, false)).toBe("ok");
    expect(consentDecision(at(JOB_PREP_CONSENT_V2), null, false)).toBe("ok");
    expect(consentDecision(null, JOB_PREP_CONSENT_V1, false)).toBe("store");
    expect(consentDecision(null, null, false)).toBe("refuse");
    // R4-M1 · a bare true, or the version of another text, never stores anything.
    expect(consentDecision(null, true, false)).toBe("refuse");
    expect(consentDecision(null, JOB_PREP_CONSENT_V2, false)).toBe("refuse");
    expect(consentDecision(at("2020-01-01"), null, false)).toBe("refuse");
    expect(hasJobPrepConsent({ jobPrepConsentAt: null, jobPrepConsentVersion: JOB_PREP_CONSENT_V1 }, false)).toBe(false);
    expect(consentProviders(at(JOB_PREP_CONSENT_V1), false)).toEqual(["anthropic"]);
    expect(consentProviders(at(JOB_PREP_CONSENT_V2), false)).toEqual(["anthropic"]);
    expect(consentProviders(at("2020-01-01"), false)).toEqual([]);
    expect(requestProviders(null, false)).toEqual(["anthropic"]);
  });
  it("on: only the 2026-12-08 text counts for a new request; old consents stay Claude-only for queued items", () => {
    expect(consentDecision(at(JOB_PREP_CONSENT_V2), null, true)).toBe("ok");
    expect(consentDecision(at(JOB_PREP_CONSENT_V1), null, true)).toBe("refuse");
    expect(consentDecision(at(JOB_PREP_CONSENT_V1), JOB_PREP_CONSENT_V2, true)).toBe("store");
    expect(consentDecision(null, JOB_PREP_CONSENT_V1, true)).toBe("refuse");
    expect(consentProviders(at(JOB_PREP_CONSENT_V2), true)).toEqual(["codex", "anthropic"]);
    expect(consentProviders(at(JOB_PREP_CONSENT_V1), true)).toEqual(["anthropic"]);
    expect(requestProviders(at(JOB_PREP_CONSENT_V1), true)).toEqual(["codex", "anthropic"]);
  });
});

describe("prepareForJob enforces the consent", () => {
  it("a crafted request without consent is refused and nothing is queued", async () => {
    const r = await prepareForJob({ jobRef: "mercor-x", consentVersion: null });
    expect(r).toEqual({ ok: false, error: "consent" });
    expect(requestJobPrep).not.toHaveBeenCalled();
    // R4-M1 · the old boolean, or any other value, does not count either
    expect(await prepareForJob({ jobRef: "mercor-x", consent: true } as unknown as Parameters<typeof prepareForJob>[0])).toEqual({ ok: false, error: "consent" });
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: "yes" })).toEqual({ ok: false, error: "consent" });
  });
  it("switch off: the first ticked request stores the PRODUCTION text version; later ones need no box", async () => {
    expect((await prepareForJob({ jobRef: "mercor-x", consentVersion: JOB_PREP_CONSENT_V1 })).ok).toBe(true);
    expect(state.row?.jobPrepConsentVersion).toBe(JOB_PREP_CONSENT_V1);
    expect(state.row?.jobPrepConsentAt).toBeInstanceOf(Date);
    expect((await prepareForJob({ jobRef: "mercor-y", consentVersion: null })).ok).toBe(true);
    expect(requestJobPrep).toHaveBeenCalledTimes(2);
  });
  it("switch on: the ticked request stores 2026-12-08; an account on 2026-11-30 is asked again", async () => {
    state.codexOn = true;
    state.row = { ...at(JOB_PREP_CONSENT_V1), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: null })).toEqual({ ok: false, error: "consent" });
    expect((await prepareForJob({ jobRef: "mercor-x", consentVersion: JOB_PREP_CONSENT_V2 })).ok).toBe(true);
    expect(state.row?.jobPrepConsentVersion).toBe(JOB_PREP_CONSENT_V2);
  });
  it("after withdrawing, the next request asks again", async () => {
    state.row = { ...at(JOB_PREP_CONSENT_V1), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    expect((await withdrawJobPrepConsent()).ok).toBe(true);
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: null })).toEqual({ ok: false, error: "consent" });
  });
  it("a new consent text version asks again", async () => {
    state.row = { ...at("2026-01-01"), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: null })).toEqual({ ok: false, error: "consent" });
  });
});

describe("R2-i1: Desfazer restores only the consent just withdrawn", () => {
  it("withdraw keeps date + text on the server; restore with that exact date puts back the SAME text (never upgraded)", async () => {
    state.codexOn = true;
    const d = new Date("2026-12-01T10:00:00Z");
    state.row = { ...at(JOB_PREP_CONSENT_V1, d), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    const w = await withdrawJobPrepConsent();
    expect(w).toEqual({ ok: true, at: d.toISOString() });
    expect(state.row).toMatchObject({ jobPrepConsentAt: null, jobPrepConsentPrevVersion: JOB_PREP_CONSENT_V1 });
    expect(await restoreJobPrepConsent(d.toISOString())).toEqual({ ok: true });
    expect(state.row).toMatchObject({ jobPrepConsentAt: d, jobPrepConsentVersion: JOB_PREP_CONSENT_V1, jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null });
    // Restored once: a second restore finds nothing kept.
    expect(await restoreJobPrepConsent(d.toISOString())).toEqual({ ok: false });
  });
  it("any other date (a crafted past date, a later one) is refused; with no withdrawal nothing is restored", async () => {
    expect(await restoreJobPrepConsent("2026-11-01T00:00:00Z")).toEqual({ ok: false });
    const d = new Date("2026-12-01T10:00:00Z");
    state.row = { ...at(JOB_PREP_CONSENT_V2, d), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    await withdrawJobPrepConsent();
    expect(await restoreJobPrepConsent("2026-11-01T00:00:00Z")).toEqual({ ok: false });
    expect(await restoreJobPrepConsent(new Date(d.getTime() + 1).toISOString())).toEqual({ ok: false });
    expect(await restoreJobPrepConsent("nonsense")).toEqual({ ok: false });
    expect(state.row?.jobPrepConsentAt).toBeNull();
    expect(await restoreJobPrepConsent(d.toISOString())).toEqual({ ok: true });
    expect(state.row?.jobPrepConsentVersion).toBe(JOB_PREP_CONSENT_V2);
  });
  it("a new consent given after withdrawing clears what was kept (restore no longer applies)", async () => {
    const d = new Date("2026-12-01T10:00:00Z");
    state.row = { ...at(JOB_PREP_CONSENT_V1, d), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    await withdrawJobPrepConsent();
    expect((await prepareForJob({ jobRef: "mercor-x", consentVersion: JOB_PREP_CONSENT_V1 })).ok).toBe(true);
    expect(state.row?.jobPrepConsentPrevAt).toBeNull();
    expect(await restoreJobPrepConsent(d.toISOString())).toEqual({ ok: false });
  });
});

describe("R4-M1: the consent is stored only for the text the client showed", () => {
  it("the switch flips between render (production text) and submit → refused, nothing stored, nothing queued", async () => {
    // Rendered with the switch off: the client shows the 2026-11-30 text and sends its version.
    const shown = JOB_PREP_CONSENT_V1;
    state.codexOn = true; // flipped before the submit
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: shown })).toEqual({ ok: false, error: "consent" });
    expect(state.row).toBeNull();
    expect(requestJobPrep).not.toHaveBeenCalled();
    // The client reloads, shows the new text and sends its version: stored as 2026-12-08.
    expect((await prepareForJob({ jobRef: "mercor-x", consentVersion: JOB_PREP_CONSENT_V2 })).ok).toBe(true);
    expect(state.row?.jobPrepConsentVersion).toBe(JOB_PREP_CONSENT_V2);
  });
  it("and the other way round: rendered on (new text), switched off before the submit → refused", async () => {
    state.codexOn = false;
    expect(await prepareForJob({ jobRef: "mercor-x", consentVersion: JOB_PREP_CONSENT_V2 })).toEqual({ ok: false, error: "consent" });
    expect(state.row).toBeNull();
  });
  it("an already valid stored consent needs no version (nothing re-stored)", async () => {
    state.row = { ...at(JOB_PREP_CONSENT_V1), jobPrepConsentPrevAt: null, jobPrepConsentPrevVersion: null };
    expect((await prepareForJob({ jobRef: "mercor-x", consentVersion: null })).ok).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });
});
