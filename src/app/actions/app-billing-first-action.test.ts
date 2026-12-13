import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapFirstActionTrial } from "@/lib/app/trial-first-action";

/** The free week starting by itself on the first Pro action (funnel audit F0.1): same rules as startTrial, a result the gate can act on. */
const { s, update, subEvent } = vi.hoisted(() => {
  const s = {
    account: { id: "a1", locale: "pt", emailVerifiedAt: new Date() as Date | null, trialUsedAt: null as Date | null, onboardingStep: 2 },
    ent: { plan: "FREE", granted: false },
    row: { id: "a1", deletedAt: null as Date | null, trialUsedAt: null as Date | null, plan: "FREE", checkoutRef: null, proGrantEndsAt: null, waitlistAt: null as Date | null, entryJobSlug: null },
    seats: 0,
    seatCap: 10,
    signupOpen: true,
  };
  return { s, update: vi.fn(async () => ({})), subEvent: vi.fn(async () => ({})) };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/app/gate", () => ({ appVisible: vi.fn(async () => true) }));
vi.mock("@/lib/mail/transactional", () => ({ providerFromEnv: () => "brevo" }));
vi.mock("@/lib/app/db", () => ({ appDb: () => ({}), usingAppPostgres: () => true }));
vi.mock("@/lib/app/entitlements-server", () => ({ currentAccess: vi.fn(async () => ({ account: s.account, ent: s.ent })) }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: vi.fn(), isAppAdmissionsOpen: vi.fn(async () => true), lockAppAdmissions: vi.fn(async () => true) }));
vi.mock("@/lib/app/preparation-load", () => ({ preparationList: vi.fn(async () => []) }));
// Onda B off: the free week is still offered.
vi.mock("@/lib/pro/onda-b-server", () => ({ trialOfferedFor: vi.fn(async () => true), ondaBFor: vi.fn(async () => ({ on: false, settings: {} })) }));
vi.mock("@/lib/app/weekly/service", () => ({ queueTrialFirstMatch: vi.fn(async () => {}) }));
vi.mock("@/lib/app/seats", () => ({
  occupiedSeats: vi.fn(async () => ({ size: s.seats })),
  seatTransaction: vi.fn(async (fn: (tx: unknown, now: Date, settings: unknown) => Promise<unknown>) =>
    fn({ academyLearner: { findUnique: async () => s.row, update }, subEvent: { create: subEvent } }, new Date("2026-12-11T10:00:00Z"), { signupOpen: s.signupOpen, seatCap: s.seatCap, trialEmailsEnabled: false }),
  ),
}));

import { currentAccess } from "@/lib/app/entitlements-server";
import { startTrial, startTrialOnFirstAction } from "./app-billing";

beforeEach(() => {
  s.account = { id: "a1", locale: "pt", emailVerifiedAt: new Date(), trialUsedAt: null, onboardingStep: 2 };
  s.ent = { plan: "FREE", granted: false };
  s.row = { id: "a1", deletedAt: null, trialUsedAt: null, plan: "FREE", checkoutRef: null, proGrantEndsAt: null, waitlistAt: null, entryJobSlug: null };
  s.seats = 0;
  s.seatCap = 10;
  s.signupOpen = true;
  update.mockClear();
  subEvent.mockClear();
});

describe("startTrialOnFirstAction", () => {
  it("starts the week and says when it ends (7 days from now)", async () => {
    const r = await startTrialOnFirstAction();
    expect(r).toEqual({ status: "started", endsAt: "2026-12-18T10:00:00.000Z" });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ plan: "TRIAL", trialEndsAt: new Date("2026-12-18T10:00:00Z") }) }));
    expect(subEvent).toHaveBeenCalledTimes(1);
  });

  it("keeps the seat cap: full puts the account on the waiting list and does not start", async () => {
    s.seats = 10;
    expect(await startTrialOnFirstAction()).toEqual({ status: "full" });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: { waitlistAt: expect.any(Date) } }));
    expect(subEvent).not.toHaveBeenCalled();
  });

  it("sign-up closed counts as full", async () => {
    s.signupOpen = false;
    expect(await startTrialOnFirstAction()).toEqual({ status: "full" });
  });

  it("free week already used → used (normal upgrade path)", async () => {
    s.account.trialUsedAt = new Date("2026-11-01");
    s.ent = { plan: "FREE", granted: false };
    expect(await startTrialOnFirstAction()).toEqual({ status: "used" });
    expect(update).not.toHaveBeenCalled();
  });

  it("double start: the second call loses the race inside the transaction, sees the week running → running, one start only", async () => {
    s.row.trialUsedAt = new Date(); // the first call already committed
    vi.mocked(currentAccess).mockResolvedValueOnce({ account: s.account, ent: s.ent } as never); // stale read before the transaction
    vi.mocked(currentAccess).mockResolvedValueOnce({ account: s.account, ent: { plan: "TRIAL", granted: false } } as never); // read after the refusal
    expect(await startTrialOnFirstAction()).toEqual({ status: "running" });
    expect(update).not.toHaveBeenCalled();
  });

  it("unverified e-mail → unavailable (today's dialog explains it), nothing written", async () => {
    s.account.emailVerifiedAt = null;
    expect(await startTrialOnFirstAction()).toEqual({ status: "unavailable", error: "verify_email" });
    expect(update).not.toHaveBeenCalled();
  });

  it("offered Pro → unavailable not_free; startTrial keeps its old result shape", async () => {
    s.ent = { plan: "PRO", granted: true };
    expect(await startTrialOnFirstAction()).toEqual({ status: "unavailable", error: "not_free" });
    expect(await startTrial()).toEqual({ ok: false, error: "not_free" });
  });

  it("startTrial still returns just { ok: true }", async () => {
    expect(await startTrial()).toEqual({ ok: true });
  });
});

describe("mapFirstActionTrial", () => {
  it("maps every refusal", () => {
    const at = new Date("2026-12-18T10:00:00Z");
    expect(mapFirstActionTrial({ ok: true, endsAt: at }, null)).toEqual({ status: "started", endsAt: at.toISOString() });
    expect(mapFirstActionTrial({ ok: false, error: "full" }, null)).toEqual({ status: "full" });
    expect(mapFirstActionTrial({ ok: false, error: "used" }, { plan: "FREE" })).toEqual({ status: "used" });
    expect(mapFirstActionTrial({ ok: false, error: "used" }, { plan: "TRIAL" })).toEqual({ status: "running" });
    for (const error of ["signed_out", "not_free", "verify_email", "pilot_intake_paused"] as const) {
      expect(mapFirstActionTrial({ ok: false, error }, null)).toEqual({ status: "unavailable", error });
    }
  });
});
