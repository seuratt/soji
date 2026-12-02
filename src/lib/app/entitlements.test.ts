import { describe, expect, it } from "vitest";
import { applicationRoom, FEATURES, FREE_ACTIVE_APPLICATIONS, FREE_CV_CHECKS_PER_MONTH, getEntitlement, type AccountLike, type Feature } from "./entitlements";

const NOW = new Date("2026-11-10T12:00:00Z");
const DAY = 86_400_000;
const later = (d: number) => new Date(NOW.getTime() + d * DAY);
const acc = (o: Partial<AccountLike> = {}): AccountLike => ({
  plan: "FREE",
  trialEndsAt: null,
  trialUsedAt: null,
  currentPeriodEnd: null,
  cvChecksMonth: null,
  cvChecksUsed: 0,
  ...o,
});
const matrix = (a: AccountLike | null) => {
  const e = getEntitlement(a, NOW);
  return Object.fromEntries(FEATURES.map((f) => [f, `${e.can(f, "view") ? "v" : "-"}${e.can(f, "edit") ? "e" : "-"}`])) as Record<Feature, string>;
};

describe("getEntitlement — spec §5 table", () => {
  it("never-paid FREE: calculator, CV check and up to 15 active applications; paid areas locked", () => {
    expect(matrix(acc())).toEqual({
      profile: "v-", applications: "ve", alerts: "--", weeklyMatch: "--", cvVersions: "--",
      academy: "--", finance: "--", aiTools: "--", cvCheck: "ve", calculator: "ve", cvAi: "--", reminders: "--",
    });
  });

  for (const plan of ["TRIAL", "ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]) {
    it(`${plan}: everything open (CV AI only when fully paid)`, () => {
      const m = matrix(acc({ plan, trialEndsAt: later(3), currentPeriodEnd: later(20), trialUsedAt: NOW }));
      // Lead decision 7 (02/12): the free week may spend its one AI preparation on CV AI too.
      for (const f of FEATURES) expect(m[f]).toBe("ve");
    });
  }

  it("CV AI: trial sees it switched off, never-paid and downgraded FREE do not get it", () => {
    const t = getEntitlement(acc({ plan: "TRIAL", trialEndsAt: later(3), trialUsedAt: NOW }), NOW);
    expect(t.aiTrialBlocked).toBe(false);
    expect([t.can("cvAi", "view"), t.can("cvAi", "edit")]).toEqual([true, true]);
    const a = getEntitlement(acc({ plan: "ACTIVE", currentPeriodEnd: later(20), trialUsedAt: later(-10) }), NOW);
    expect([a.aiTrialBlocked, a.can("cvAi", "edit")]).toEqual([false, true]);
    const d = getEntitlement(acc({ trialUsedAt: later(-60) }), NOW);
    expect([d.can("cvAi", "view"), d.can("cvAi", "edit")]).toEqual([false, false]);
    // Trial past its end (+ grace) reads as FREE.
    expect(getEntitlement(acc({ plan: "TRIAL", trialEndsAt: later(-5), trialUsedAt: later(-12) }), NOW).can("cvAi", "view")).toBe(false);
  });

  it("downgraded FREE (paid before): read-only on paid data, alerts/academy/AI closed", () => {
    const e = getEntitlement(acc({ trialUsedAt: later(-60) }), NOW);
    expect(e.readOnly).toBe(true);
    expect(matrix(acc({ trialUsedAt: later(-60) }))).toEqual({
      profile: "v-", applications: "ve", alerts: "--", weeklyMatch: "v-", cvVersions: "v-",
      academy: "--", finance: "v-", aiTools: "--", cvCheck: "ve", calculator: "ve", cvAi: "--", reminders: "v-",
    });
  });

  it("no account: nothing", () => {
    for (const f of FEATURES) expect(getEntitlement(null, NOW).can(f, "view")).toBe(false);
  });

  it("unknown plan value reads as FREE", () => {
    expect(getEntitlement(acc({ plan: "GOLD" }), NOW).paid).toBe(false);
  });

  it("trial limited flag only on TRIAL", () => {
    expect(getEntitlement(acc({ plan: "TRIAL", trialEndsAt: later(3) }), NOW).trialLimited).toBe(true);
    expect(getEntitlement(acc({ plan: "ACTIVE", currentPeriodEnd: later(3) }), NOW).trialLimited).toBe(false);
  });
});

describe("dates past the grace period read as FREE (late or lost webhook)", () => {
  it("trial ended 3 days ago", () => {
    expect(getEntitlement(acc({ plan: "TRIAL", trialEndsAt: later(-3), trialUsedAt: later(-10) }), NOW).plan).toBe("FREE");
  });
  it("trial ended 1 day ago: FREE and read-only, no grace for the free week (DEC-13)", () => {
    const e = getEntitlement(acc({ plan: "TRIAL", trialEndsAt: later(-1), trialUsedAt: later(-8) }), NOW);
    expect(e.plan).toBe("FREE");
    expect(e.readOnly).toBe(true);
  });
  it("trial ends exactly now: FREE; one millisecond before: TRIAL", () => {
    expect(getEntitlement(acc({ plan: "TRIAL", trialEndsAt: NOW, trialUsedAt: later(-7) }), NOW).plan).toBe("FREE");
    expect(getEntitlement(acc({ plan: "TRIAL", trialEndsAt: new Date(NOW.getTime() + 1), trialUsedAt: later(-7) }), NOW).plan).toBe("TRIAL");
  });
  it("canceled period over", () => {
    const e = getEntitlement(acc({ plan: "CANCELED_UNTIL_END", currentPeriodEnd: later(-5), trialUsedAt: later(-40) }), NOW);
    expect(e.plan).toBe("FREE");
    expect(e.readOnly).toBe(true);
  });
});

describe("CV checks on the free plan", () => {
  it(`${FREE_CV_CHECKS_PER_MONTH} per month, blocked after`, () => {
    const used = (n: number) => getEntitlement(acc({ cvChecksMonth: "2026-11", cvChecksUsed: n }), NOW);
    expect(used(0).cvChecksLeft).toBe(3);
    expect(used(2).can("cvCheck", "edit")).toBe(true);
    expect(used(3).cvChecksLeft).toBe(0);
    expect(used(3).can("cvCheck", "edit")).toBe(false);
  });
  it("a new month resets the counter", () => {
    expect(getEntitlement(acc({ cvChecksMonth: "2026-10", cvChecksUsed: 3 }), NOW).cvChecksLeft).toBe(3);
  });
  it("paid plans are unlimited", () => {
    expect(getEntitlement(acc({ plan: "ACTIVE", currentPeriodEnd: later(10), cvChecksMonth: "2026-11", cvChecksUsed: 50 }), NOW).cvChecksLeft).toBe("unlimited");
  });
});

describe("applications on the free plan (Pedro 2026-11-25: up to 15 active)", () => {
  it("free can add while fewer than 15 are active; paid has no limit", () => {
    const free = getEntitlement(acc(), NOW);
    expect(applicationRoom(free, 14)).toBe(true);
    expect(applicationRoom(free, FREE_ACTIVE_APPLICATIONS)).toBe(false);
    const paid = getEntitlement(acc({ plan: "ACTIVE", currentPeriodEnd: later(20), trialUsedAt: later(-10) }), NOW);
    expect(applicationRoom(paid, 500)).toBe(true);
  });
});
