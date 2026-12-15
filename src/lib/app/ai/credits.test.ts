import { describe, expect, it } from "vitest";
import {
  addMonths, billingMonth, billingPeriodOf, chargeCredits, creditCost, creditPlanOf, creditsAllowance, creditWindow, inWindow, lisbonMidnight, lisbonMonth, PLAN_CREDITS, PRO_CREDITS, proCredits, rowCredits, SPEND_KIND,
} from "./credits";

const base = { spent: 0, extraGranted: 0, extraSpentBefore: 0, extraSpentInWindow: 0 };

describe("AI credits · costs (Pedro 2026-12-13)", () => {
  it("full preparation 3, CV only 2, message 1, cover letter 1; JobPrep kind null is the full one", () => {
    expect(creditCost(null)).toBe(3);
    expect(creditCost("FULL")).toBe(3);
    expect(creditCost("REVIEW")).toBe(2);
    expect(creditCost("LANGUAGE")).toBe(2);
    expect(creditCost("CREATE")).toBe(2);
    expect(creditCost("MESSAGE")).toBe(1);
    expect(creditCost("LETTER")).toBe(1);
  });
  it("packs convert at the same price: JOB_PREP unit = 3, CV_REVIEW unit = 2, AI_CREDIT = 1; other kinds hold none", () => {
    expect(rowCredits("JOB_PREP", 3)).toBe(9);
    expect(rowCredits("JOB_PREP", 10)).toBe(30);
    expect(rowCredits("CV_REVIEW", 5)).toBe(10);
    expect(rowCredits("JOB_PREP", -1)).toBe(-3);
    expect(rowCredits("CV_REVIEW", -1)).toBe(-2);
    expect(rowCredits(SPEND_KIND, -2)).toBe(-2);
    expect(rowCredits("INTERVIEW", 4)).toBe(0);
  });
});

describe("AI credits · plans and allowances", () => {
  it("maps entitlements: no AI → none; free plan (Onda B) and free week → free 3; pass → 10; Pro → 40", () => {
    expect(PLAN_CREDITS).toEqual({ free: 3, pass: 10, pro: 40 });
    expect(creditPlanOf({ paid: false, trialLimited: false }, false)).toBe("none");
    expect(creditPlanOf({ paid: true, trialLimited: true, freePrep: true }, false)).toBe("free");
    expect(creditPlanOf({ paid: true, trialLimited: true }, false)).toBe("free");
    expect(creditPlanOf({ paid: true, trialLimited: false }, true)).toBe("pass");
    expect(creditPlanOf({ paid: true, trialLimited: false }, false)).toBe("pro");
  });
  it("plan credits first, extras after; none gets nothing even with packs", () => {
    expect(creditsAllowance({ ...base, plan: "none", extraGranted: 9 })).toEqual({ limit: 0, used: 0, left: 0, planLeft: 0, extra: 0 });
    expect(creditsAllowance({ ...base, plan: "free" })).toEqual({ limit: 3, used: 0, left: 3, planLeft: 3, extra: 0 });
    expect(creditsAllowance({ ...base, plan: "pass", spent: 4 })).toEqual({ limit: 10, used: 4, left: 6, planLeft: 6, extra: 0 });
    expect(creditsAllowance({ ...base, plan: "pro", spent: 12, extraGranted: 9 })).toEqual({ limit: 40, used: 12, left: 37, planLeft: 28, extra: 9 });
  });
  it("free: one full preparation uses all 3; a pack of 3 preparations adds 9 after it", () => {
    expect(creditsAllowance({ ...base, plan: "free", spent: 3 }).left).toBe(0);
    expect(creditsAllowance({ ...base, plan: "free", spent: 3, extraGranted: rowCredits("JOB_PREP", 3) }).left).toBe(9);
  });
  it("spends past the plan come from extras; old JOB_PREP -1 / CV_REVIEW -1 rows read as 3 and 2", () => {
    // Pro used 40 + 2 more (CV review paid with an old CV_REVIEW pack unit): 2 of the 10 pack credits gone.
    const a = creditsAllowance({ ...base, plan: "pro", spent: 42, extraGranted: rowCredits("CV_REVIEW", 5), extraSpentInWindow: -rowCredits("CV_REVIEW", -1) });
    expect(a).toEqual({ limit: 40, used: 40, left: 8, planLeft: 0, extra: 8 });
    // Extras spent in earlier periods stay spent.
    expect(creditsAllowance({ ...base, plan: "pro", extraGranted: 9, extraSpentBefore: 3 }).extra).toBe(6);
  });
  it("a plan-paid item of the period that FAILS frees plan credits that cover the extra-paid one (extras come back)", () => {
    // 41 spent with 3 from extras (one item past the 40); then a 3-credit plan item fails → spent 38: nothing over the plan.
    expect(creditsAllowance({ ...base, plan: "pro", spent: 41, extraGranted: 9, extraSpentInWindow: 3 }).extra).toBe(8);
    expect(creditsAllowance({ ...base, plan: "pro", spent: 38, extraGranted: 9, extraSpentInWindow: 3 })).toMatchObject({ used: 38, planLeft: 2, extra: 9 });
  });
});

describe("AI credits · charging", () => {
  it("refuses when left < cost (not just left > 0)", () => {
    expect(chargeCredits({ left: 2, planLeft: 2 }, 3)).toEqual({ ok: false, fromPlan: 0, fromExtra: 0 });
    expect(chargeCredits({ left: 1, planLeft: 1 }, 2).ok).toBe(false);
    expect(chargeCredits({ left: 1, planLeft: 1 }, 1)).toEqual({ ok: true, fromPlan: 1, fromExtra: 0 });
  });
  it("splits plan and extras; a free regeneration (cost 0) always passes", () => {
    expect(chargeCredits({ left: 10, planLeft: 1 }, 3)).toEqual({ ok: true, fromPlan: 1, fromExtra: 2 });
    expect(chargeCredits({ left: 9, planLeft: 0 }, 2)).toEqual({ ok: true, fromPlan: 0, fromExtra: 2 });
    expect(chargeCredits({ left: 0, planLeft: 0 }, 0)).toEqual({ ok: true, fromPlan: 0, fromExtra: 0 });
  });
  it("FAILED gives credits back: the item stops counting, so spent drops and the allowance returns", () => {
    const before = creditsAllowance({ ...base, plan: "free", spent: 3 });
    expect(chargeCredits(before, 1).ok).toBe(false);
    const after = creditsAllowance({ ...base, plan: "free", spent: 0 });
    expect(chargeCredits(after, 3)).toEqual({ ok: true, fromPlan: 3, fromExtra: 0 });
  });
});

describe("AI credits · periods (Lisbon)", () => {
  it("Lisbon midnight is 23:00 UTC the day before in summer and 00:00 UTC in winter", () => {
    expect(lisbonMidnight("2026-07-01").toISOString()).toBe("2026-06-30T23:00:00.000Z");
    expect(lisbonMidnight("2026-12-01").toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
  it("month rollover: 31 Dec 23:30 Lisbon is still December; 1 Jan 00:00 starts January", () => {
    expect(lisbonMonth(new Date("2026-12-31T23:30:00Z"))).toEqual({ start: "2026-12-01", next: "2027-01-01" });
    expect(lisbonMonth(new Date("2027-01-01T00:00:00Z"))).toEqual({ start: "2027-01-01", next: "2027-02-01" });
    // Summer: 31 Aug 23:30 UTC is 1 Sep 00:30 in Lisbon.
    expect(lisbonMonth(new Date("2026-08-31T23:30:00Z")).start).toBe("2026-09-01");
  });
  it("Pro window is the Lisbon calendar month; items before it do not count", () => {
    const w = creditWindow("pro", new Date("2026-12-13T10:00:00Z"));
    expect(w).toMatchObject({ period: "month", resetsOn: "2027-01-01", to: null });
    expect(w.from!.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(inWindow(w, new Date("2026-11-30T23:59:59Z"))).toBe(false);
    expect(inWindow(w, new Date("2026-12-01T00:00:00Z"))).toBe(true);
  });
  it("pass window is the pass grant; free is one-time (every item ever, no reset)", () => {
    const pass = { startsAt: new Date("2026-12-10T09:00:00Z"), endsAt: new Date("2026-12-17T09:00:00Z") };
    const w = creditWindow("pass", new Date("2026-12-13T10:00:00Z"), pass);
    expect(w).toMatchObject({ period: "pass", from: pass.startsAt, to: pass.endsAt, resetsOn: "2026-12-17" });
    expect(inWindow(w, new Date("2026-12-09T09:00:00Z"))).toBe(false);
    expect(inWindow(w, new Date("2026-12-17T09:00:00Z"))).toBe(false);
    const f = creditWindow("free", new Date());
    expect(f).toEqual({ period: "free", from: null, to: null, resetsOn: null });
    expect(inWindow(f, new Date("2020-01-01T00:00:00Z"))).toBe(true);
  });
});

describe("billing-date month (Pedro 2026-12-14)", () => {
  it("steps monthly from the billing anchor, clamping short months", () => {
    const a = new Date("2026-01-31T10:00:00Z");
    expect(addMonths(a, 1).toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(addMonths(a, 2).toISOString()).toBe("2026-03-31T10:00:00.000Z");
    const b = billingMonth(new Date("2026-11-17T09:00:00Z"), new Date("2026-12-14T12:00:00Z"));
    expect(b.start.toISOString()).toBe("2026-11-17T09:00:00.000Z");
    expect(b.next.toISOString()).toBe("2026-12-17T09:00:00.000Z");
    const q = billingMonth(new Date("2026-10-05T00:00:00Z"), new Date("2026-12-06T00:00:00Z"));
    expect(q.start.toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });
  it("Pro window uses the anchor and resets on the billing day", () => {
    const w = creditWindow("pro", new Date("2026-12-14T12:00:00Z"), null, new Date("2026-11-17T09:00:00Z"));
    expect(w.from?.toISOString()).toBe("2026-11-17T09:00:00.000Z");
    expect(w.resetsOn).toBe("2026-12-17");
  });
  it("a pass leftover adds on top of the 40", () => {
    const a = creditsAllowance({ plan: "pro", spent: 3, extraGranted: 0, extraSpentBefore: 0, extraSpentInWindow: 0, bonus: 7 });
    expect(a.limit).toBe(47);
    expect(a.left).toBe(44);
  });
  it("a pass leftover adds on top of the yearly 60 too", () => {
    const a = creditsAllowance({ ...base, plan: "pro", spent: 3, bonus: 7, proPeriod: "year" });
    expect(a.limit).toBe(67);
  });
});

describe("AI credits · Pro by billing period (Pedro 2026-12-15)", () => {
  it("monthly 40, every 3 months 50 a month, yearly 60 a month; unknown or offered Pro → 40", () => {
    expect(PRO_CREDITS).toEqual({ month: 40, quarter: 50, year: 60 });
    expect(proCredits("month")).toBe(40);
    expect(proCredits("quarter")).toBe(50);
    expect(proCredits("year")).toBe(60);
    expect(proCredits(null)).toBe(40);
    expect(proCredits(undefined)).toBe(40);
    expect(PLAN_CREDITS.pro).toBe(40);
  });
  it("the allowance follows the period; the pass and the free plan never change", () => {
    expect(creditsAllowance({ ...base, plan: "pro", spent: 12, proPeriod: "month" })).toMatchObject({ limit: 40, left: 28 });
    expect(creditsAllowance({ ...base, plan: "pro", spent: 12, proPeriod: "quarter" })).toMatchObject({ limit: 50, left: 38 });
    expect(creditsAllowance({ ...base, plan: "pro", spent: 12, proPeriod: "year", extraGranted: 3 })).toMatchObject({ limit: 60, left: 51, planLeft: 48, extra: 3 });
    expect(creditsAllowance({ ...base, plan: "pass", spent: 4, proPeriod: "year" }).limit).toBe(10);
    expect(creditsAllowance({ ...base, plan: "free", proPeriod: "year" }).limit).toBe(3);
    expect(creditsAllowance({ ...base, plan: "none", proPeriod: "year" }).limit).toBe(0);
  });
  it("over the yearly 60, extras pay only for what is past 60", () => {
    const a = creditsAllowance({ ...base, plan: "pro", spent: 63, extraGranted: 9, extraSpentInWindow: 3, proPeriod: "year" });
    expect(a).toEqual({ limit: 60, used: 60, left: 6, planLeft: 0, extra: 6 });
    expect(chargeCredits(creditsAllowance({ ...base, plan: "pro", spent: 41, proPeriod: "quarter" }), 3)).toEqual({ ok: true, fromPlan: 3, fromExtra: 0 });
    expect(chargeCredits(creditsAllowance({ ...base, plan: "pro", spent: 41, proPeriod: "month" }), 3).ok).toBe(false);
  });
  it("period of the stored subscription: cadence first, else the length of the current period", () => {
    const d = (s: string) => new Date(s);
    expect(billingPeriodOf({ cadence: "MONTHLY", periodStart: d("2026-12-01T00:00:00Z"), periodEnd: d("2027-01-01T00:00:00Z") })).toBe("month");
    expect(billingPeriodOf({ cadence: "YEARLY", periodStart: d("2026-12-01T00:00:00Z"), periodEnd: d("2027-12-01T00:00:00Z") })).toBe("year");
    // Onda B quarter: Stripe month × 3 is projected as cadence "OTHER"; told apart by its ~90-day period.
    expect(billingPeriodOf({ cadence: "OTHER", periodStart: d("2026-11-30T00:00:00Z"), periodEnd: d("2027-02-28T00:00:00Z") })).toBe("quarter");
    expect(billingPeriodOf({ cadence: "OTHER", periodStart: d("2026-12-15T10:00:00Z"), periodEnd: d("2027-03-15T10:00:00Z") })).toBe("quarter");
    expect(billingPeriodOf({ cadence: "OTHER", periodStart: d("2026-12-15T10:00:00Z"), periodEnd: d("2027-12-15T10:00:00Z") })).toBe("year");
    expect(billingPeriodOf({ cadence: "OTHER", periodStart: d("2027-02-01T00:00:00Z"), periodEnd: d("2027-03-01T00:00:00Z") })).toBe("month");
    expect(billingPeriodOf({ cadence: null, periodStart: d("2026-12-15T10:00:00Z"), periodEnd: d("2027-03-15T10:00:00Z") })).toBe("quarter");
    // Unknown → monthly 40 (never more than what was paid for).
    expect(billingPeriodOf({ cadence: "OTHER", periodStart: null, periodEnd: null })).toBe("month");
    expect(billingPeriodOf(null)).toBe("month");
  });
});
