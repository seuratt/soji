import { beforeEach, describe, expect, it, vi } from "vitest";
import { CV_AI_CONSENT_LEGACY, CV_AI_CONSENT_V2 } from "@/lib/app/job-prep/core";

/**
 * R4 · the CV-AI consent (review / other language). M1: stored only for the text the client showed (the switch may flip
 * between render and submit). M2: "Retirar" in Settings with Desfazer, restoring only the exact consent withdrawn, once.
 */
type Row = { cvAiConsentAt: Date | null; cvAiConsentVersion: string | null; cvAiConsentPrevAt: Date | null; cvAiConsentPrevVersion: string | null };
const { state, createRequest, update, updateMany } = vi.hoisted(() => {
  const state = { row: { cvAiConsentAt: null, cvAiConsentVersion: null, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null } as Row, codexOn: false };
  const apply = (data: Partial<Row>) => {
    state.row = { ...state.row, ...data };
  };
  return {
    state,
    createRequest: vi.fn(async () => ({ ok: true as const, id: "r1" })),
    update: vi.fn(async ({ data }: { data: Partial<Row> }) => (apply(data), {})),
    updateMany: vi.fn(async ({ where, data }: { where: { cvAiConsentAt: null; cvAiConsentPrevAt: Date }; data: Partial<Row> }) => {
      if (state.row.cvAiConsentAt !== where.cvAiConsentAt || state.row.cvAiConsentPrevAt?.getTime() !== where.cvAiConsentPrevAt.getTime()) return { count: 0 };
      apply(data);
      return { count: 1 };
    }),
  };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: vi.fn(async () => ({ aiCodexConsent: state.codexOn })) }));
vi.mock("@/lib/app/entitlements-server", () => ({
  currentAccess: vi.fn(async () => ({ account: { id: "acc1", locale: "pt", ...state.row }, ent: { paid: true, readOnly: false, trialLimited: false, can: () => true } })),
}));
vi.mock("@/lib/app/db", () => ({ appDb: () => ({ academyLearner: { findUnique: vi.fn(async () => state.row), update, updateMany } }) }));
vi.mock("@/lib/app/cv-ai/service", () => ({ createRequest, createCvFromAnswers: vi.fn() }));

import { requestCvAi, restoreCvAiConsent, withdrawCvAiConsent } from "./app-cv-ai";

const empty = (): Row => ({ cvAiConsentAt: null, cvAiConsentVersion: null, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null });
beforeEach(() => {
  state.row = empty();
  state.codexOn = false;
  createRequest.mockClear();
  update.mockClear();
});

describe("R4-M1: requestCvAi stores the consent only for the text the client showed", () => {
  it("switch flipped ON between render (production text) and submit → consent refused, nothing stored, nothing queued", async () => {
    state.codexOn = true;
    expect(await requestCvAi("v1", "REVIEW", null, { consentVersion: CV_AI_CONSENT_LEGACY })).toEqual({ ok: false, error: "consent" });
    expect(state.row.cvAiConsentAt).toBeNull();
    expect(createRequest).not.toHaveBeenCalled();
    expect((await requestCvAi("v1", "REVIEW", null, { consentVersion: CV_AI_CONSENT_V2 })).ok).toBe(true);
    expect(state.row).toMatchObject({ cvAiConsentVersion: CV_AI_CONSENT_V2 });
  });
  it("switch flipped OFF between render (new text) and submit → refused; the production text stores a date only", async () => {
    expect(await requestCvAi("v1", "REVIEW", null, { consentVersion: CV_AI_CONSENT_V2 })).toEqual({ ok: false, error: "consent" });
    expect(state.row.cvAiConsentAt).toBeNull();
    expect((await requestCvAi("v1", "LANGUAGE", "en", { consentVersion: CV_AI_CONSENT_LEGACY })).ok).toBe(true);
    expect(state.row.cvAiConsentAt).toBeInstanceOf(Date);
    expect(state.row.cvAiConsentVersion).toBeNull();
  });
  it("the old boolean never counts", async () => {
    expect(await requestCvAi("v1", "REVIEW", null, { consent: true } as never)).toEqual({ ok: false, error: "consent" });
  });
});

describe("R4-M2: Retirar the CV-AI consent, Desfazer once", () => {
  it("withdraw → the next review asks again; restore with the exact date puts back the same text, once", async () => {
    state.codexOn = true;
    const d = new Date("2026-12-08T10:00:00Z");
    state.row = { ...empty(), cvAiConsentAt: d, cvAiConsentVersion: CV_AI_CONSENT_V2 };
    expect(await withdrawCvAiConsent()).toEqual({ ok: true, at: d.toISOString() });
    expect(state.row).toMatchObject({ cvAiConsentAt: null, cvAiConsentPrevAt: d, cvAiConsentPrevVersion: CV_AI_CONSENT_V2 });
    expect(await requestCvAi("v1", "REVIEW", null, {})).toEqual({ ok: false, error: "consent" });
    expect(await restoreCvAiConsent("2026-12-01T00:00:00Z")).toEqual({ ok: false });
    expect(await restoreCvAiConsent(d.toISOString())).toEqual({ ok: true });
    expect(state.row).toMatchObject({ cvAiConsentAt: d, cvAiConsentVersion: CV_AI_CONSENT_V2, cvAiConsentPrevAt: null, cvAiConsentPrevVersion: null });
    expect(await restoreCvAiConsent(d.toISOString())).toEqual({ ok: false });
    expect((await requestCvAi("v1", "REVIEW", null, {})).ok).toBe(true);
  });
  it("an older (production) consent is restored as it was, never upgraded to the new text", async () => {
    state.codexOn = true;
    const d = new Date("2026-11-01T10:00:00Z");
    state.row = { ...empty(), cvAiConsentAt: d };
    await withdrawCvAiConsent();
    expect(await restoreCvAiConsent(d.toISOString())).toEqual({ ok: true });
    expect(state.row.cvAiConsentVersion).toBeNull();
  });
  it("a new consent after withdrawing clears what was kept", async () => {
    const d = new Date("2026-11-01T10:00:00Z");
    state.row = { ...empty(), cvAiConsentAt: d };
    await withdrawCvAiConsent();
    expect((await requestCvAi("v1", "REVIEW", null, { consentVersion: CV_AI_CONSENT_LEGACY })).ok).toBe(true);
    expect(state.row.cvAiConsentPrevAt).toBeNull();
    expect(await restoreCvAiConsent(d.toISOString())).toEqual({ ok: false });
  });
});
