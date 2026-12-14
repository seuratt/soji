import { describe, expect, it } from "vitest";
import { FEATURES, getEntitlement, type AccountLike } from "./entitlements";
import { grantConflict, grantStatus, type GrantAccount } from "./pro-grant";
import { boughtCourse, hasPaid } from "@/lib/academy/access";

const NOW = new Date("2026-11-24T12:00:00Z");
const DAY = 86_400_000;
const at = (d: number) => new Date(NOW.getTime() + d * DAY);
const acc = (o: Partial<AccountLike> = {}): AccountLike => ({
  plan: "FREE", trialEndsAt: null, trialUsedAt: null, currentPeriodEnd: null, cvChecksMonth: null, cvChecksUsed: 0, ...o,
});
const owner = (o: Partial<GrantAccount> = {}): GrantAccount => ({
  deletedAt: null, emailVerifiedAt: at(-10), plan: "FREE", trialEndsAt: null, currentPeriodEnd: null,
  stripeSubId: null, checkoutRef: null, proGrantEndsAt: null, ...o,
});

describe("offered PRO entitlement (APP-136, contract APP-122 §5)", () => {
  it("opens the base PRO on a FREE account, without trial limits, PRO+ or a paid plan", () => {
    const e = getEntitlement(acc({ proGrantEndsAt: at(30) }), NOW);
    expect(e).toMatchObject({ plan: "FREE", paid: true, granted: true, readOnly: false, trialLimited: false, aiTrialBlocked: false, plus: false });
    expect(e.grantEndsAt).toEqual(at(30));
    for (const f of FEATURES) expect([f, e.can(f, "view"), e.can(f, "edit")]).toEqual([f, true, true]);
    expect(getEntitlement(acc({ proGrantEndsAt: at(30), tier: "PRO_PLUS" }), NOW).plus).toBe(false);
  });

  it("ends at the exact instant, with no Stripe grace, and leaves the data readable", () => {
    const end = new Date(NOW.getTime() + 1);
    expect(getEntitlement(acc({ proGrantEndsAt: end }), NOW).granted).toBe(true);
    const after = getEntitlement(acc({ proGrantEndsAt: NOW }), NOW);
    expect(after).toMatchObject({ paid: false, granted: false, grantEndsAt: null, readOnly: true });
    // Pedro 2026-11-25: applications stay editable; CV Studio (14/12): CVs too, every plan.
    // Pedro 2026-11-25: applications stay editable on the free plan (up to 15 active); the rest of the paid data is read-only.
    expect([after.can("applications", "view"), after.can("applications", "edit"), after.can("cvVersions", "edit"), after.can("academy", "view")]).toEqual([true, true, true, false]);
  });

  it("a live, late or cancelling Stripe subscription takes precedence and keeps its own label", () => {
    for (const plan of ["ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"]) {
      const e = getEntitlement(acc({ plan, currentPeriodEnd: at(10), tier: "PRO_PLUS", proGrantEndsAt: at(30) }), NOW);
      expect([plan, e.plan, e.granted, e.plus]).toEqual([plan, plan, false, true]);
    }
  });

  it("does not consume or change the free week", () => {
    const e = getEntitlement(acc({ proGrantEndsAt: at(5) }), NOW);
    expect(e.plan).toBe("FREE");
    expect(getEntitlement(acc({ proGrantEndsAt: at(-1), trialUsedAt: null }), NOW).plan).toBe("FREE");
  });
});

describe("grantConflict", () => {
  it("accepts a verified FREE account, including one whose offer or trial already ended", () => {
    expect(grantConflict(owner(), NOW)).toBeNull();
    expect(grantConflict(owner({ proGrantEndsAt: at(-1) }), NOW)).toBeNull();
    expect(grantConflict(owner({ plan: "TRIAL", trialEndsAt: at(-1), trialUsedAt: at(-8) } as Partial<GrantAccount>), NOW)).toBeNull();
  });

  it("refuses what the contract excludes", () => {
    expect(grantConflict(null, NOW)).toBe("unavailable");
    expect(grantConflict(owner({ deletedAt: at(-1) }), NOW)).toBe("unavailable");
    expect(grantConflict(owner({ emailVerifiedAt: null }), NOW)).toBe("unverified");
    expect(grantConflict(owner({ emailVerifiedAt: null }), NOW, { requireVerified: false })).toBeNull();
    expect(grantConflict(owner({ plan: "TRIAL", trialEndsAt: at(3) }), NOW)).toBe("trial");
    expect(grantConflict(owner({ checkoutRef: "c" }), NOW)).toBe("checkout");
    expect(grantConflict(owner({ plan: "ACTIVE", currentPeriodEnd: at(10), stripeSubId: "sub" }), NOW)).toBe("subscription");
    expect(grantConflict(owner({ plan: "PAST_DUE", currentPeriodEnd: at(-1), stripeSubId: "sub" }), NOW)).toBe("subscription");
    // The webhook has not closed it yet: still treated as a subscription.
    expect(grantConflict(owner({ plan: "ACTIVE", currentPeriodEnd: at(-5), stripeSubId: "sub" }), NOW)).toBe("subscription");
    expect(grantConflict(owner({ proGrantEndsAt: at(1) }), NOW)).toBe("granted");
  });
});

describe("grantStatus", () => {
  it("reads revoked first, then the window", () => {
    expect(grantStatus({ startsAt: at(-1), endsAt: at(29), revokedAt: null }, NOW)).toBe("ACTIVE");
    expect(grantStatus({ startsAt: at(-31), endsAt: at(-1), revokedAt: null }, NOW)).toBe("ENDED");
    expect(grantStatus({ startsAt: at(-1), endsAt: at(29), revokedAt: NOW }, NOW)).toBe("REVOKED");
    expect(grantStatus({ startsAt: at(1), endsAt: at(31), revokedAt: null }, NOW)).toBe("SCHEDULED");
  });
});

describe("Academy access (APP-137 regression)", () => {
  const learner = (o: Record<string, unknown> = {}) => ({ paidAt: null, refundedAt: null, plan: "FREE", trialEndsAt: null, trialUsedAt: null, currentPeriodEnd: null, ...o });
  it("offered PRO opens the paid course while it runs and closes it at the end; a bought course stays", () => {
    expect(hasPaid(learner({ proGrantEndsAt: new Date(Date.now() + DAY) }))).toBe(true);
    expect(hasPaid(learner({ proGrantEndsAt: new Date(Date.now() - 1) }))).toBe(false);
    const bought = learner({ paidAt: at(-40), proGrantEndsAt: new Date(Date.now() - 1) });
    expect([hasPaid(bought), boughtCourse(bought)]).toEqual([true, true]);
  });
});
