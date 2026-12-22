import { describe, expect, it } from "vitest";
import { checkoutEvent, isProEvent, isProViewEvent, proEventPath, proFunnelCounts } from "./pro-funnel-events";

describe("payment funnel events", () => {
  it("accepts only known names, and only views from the browser", () => {
    expect(isProEvent("plan-view")).toBe(true);
    expect(isProEvent(checkoutEvent("open", "pass"))).toBe(true);
    expect(isProEvent("checkout-open-week")).toBe(false);
    expect(isProEvent("x' OR 1=1")).toBe(false);
    expect(isProViewEvent("limit-view")).toBe(true);
    expect(isProViewEvent(checkoutEvent("click", "month"))).toBe(false);
  });
  it("adds rows into the funnel and ignores other events", () => {
    const rows = [
      { path: proEventPath("plan-view"), n: 40 },
      { path: proEventPath("limit-view"), n: 3 },
      { path: proEventPath("credits-view"), n: 2 },
      { path: proEventPath("checkout-click-month"), n: 4 },
      { path: proEventPath("checkout-click-pass"), n: 2 },
      { path: proEventPath("checkout-open-month"), n: 3 },
      { path: proEventPath("checkout-fail-pass"), n: 1 },
      { path: "event/apply-app/open-world", n: 99 },
    ];
    expect(proFunnelCounts(rows)).toEqual({ plan: 40, limit: 3, credits: 2, click: 6, open: 3, fail: 1, byPlan: { month: 4, quarter: 0, year: 0, pass: 2 } });
  });
});
