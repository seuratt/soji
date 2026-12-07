import { beforeEach, describe, expect, it, vi } from "vitest";

/** APP-555 round 4: the cron steps run on their own; a failing league step never stops the extensions pass. */
const h = vi.hoisted(() => ({ league: vi.fn(), reconcile: vi.fn(), referrals: vi.fn() }));
vi.mock("@/lib/cron-auth", () => ({ cronSecretOk: () => true }));
vi.mock("@/lib/app/settings", () => ({ getAppSettings: async () => ({ enabled: true, gamification: "on", gamificationPeers: false, appInvites: true, billingEnabled: true }) }));
vi.mock("@/lib/app/gamification/phase2-service", () => ({ computePeerStats: vi.fn(), runLeagueWeek: h.league }));
vi.mock("@/lib/app/invites/service", () => ({ processInvites: h.referrals }));
vi.mock("@/lib/app/stripe-app", () => ({ getAppStripe: () => ({}) }));
vi.mock("@/lib/app/weekly/core", () => ({ lisbonClock: () => ({ weekday: 3, hour: 4 }) }));
vi.mock("@/lib/app/extension-reconcile", () => ({ reconcilePendingExtensions: h.reconcile }));

import { GET } from "./route";

beforeEach(() => {
  h.league.mockReset().mockRejectedValue(new Error("league down"));
  h.referrals.mockReset().mockResolvedValue({ renewal: 1 });
  h.reconcile.mockReset().mockResolvedValue({ checked: 1, applied: 1, voided: 0, failed: 0 });
});

describe("app-game cron", () => {
  it("a failing league step is reported and the invites and extensions passes still run", async () => {
    const res = await GET(new Request("http://x.test/api/cron/app-game"));
    const body = await res.json();
    expect(body.league).toEqual({ error: "league down" });
    expect(body.invites).toEqual({ renewal: 1 });
    expect(body.extensions).toMatchObject({ applied: 1 });
    expect(h.reconcile).toHaveBeenCalledTimes(1);
  });
});
