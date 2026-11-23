import { describe, expect, it } from "vitest";
import { periodEnd, planFromSubscription, subEventFor } from "./billing";

describe("planFromSubscription (APP-041)", () => {
  const s = (status: string, cancel = false) => ({ status, cancel_at_period_end: cancel, current_period_end: 1 });
  it("maps Stripe states to plans, never granting access by accident", () => {
    expect(planFromSubscription(s("active"))).toBe("ACTIVE");
    expect(planFromSubscription(s("active", true))).toBe("CANCELED_UNTIL_END");
    expect(planFromSubscription(s("past_due"))).toBe("PAST_DUE");
    expect(planFromSubscription(s("unpaid"))).toBe("PAST_DUE");
    expect(planFromSubscription(s("canceled"))).toBe("FREE");
    expect(planFromSubscription(s("incomplete"))).toBe("FREE");
    expect(planFromSubscription(s("weird"))).toBe("FREE");
  });
  it("writes the right history event", () => {
    expect(subEventFor("FREE", "ACTIVE")).toBe("SUBSCRIBED");
    expect(subEventFor("PAST_DUE", "ACTIVE")).toBe("REACTIVATED");
    expect(subEventFor("ACTIVE", "CANCELED_UNTIL_END")).toBe("CANCELED");
    expect(subEventFor("CANCELED_UNTIL_END", "FREE")).toBe("ENDED");
    expect(subEventFor("ACTIVE", "ACTIVE")).toBeNull();
  });
  it("reads the period end from the item or the subscription", () => {
    expect(periodEnd({ items: { data: [{ current_period_end: 5 }] } })).toBe(5);
    expect(periodEnd({ current_period_end: 7 })).toBe(7);
    expect(periodEnd({})).toBeNull();
  });
});

describe("pickPrices (price group by amount)", () => {
  const p = (interval: "month" | "year", unit_amount: number, created: number) => ({ unit_amount, created, recurring: { interval, interval_count: 1 } }) as never;
  const list = [p("month", 1900, 1), p("year", 19000, 2), p("month", 2400, 3), p("year", 24000, 4), p("month", 2900, 5), p("year", 29000, 6)];
  it("founders get 19/190 even though 29/290 is newer", async () => {
    const { pickPrices } = await import("./stripe-app");
    const r = pickPrices(list, { month: 1900, year: 19000 });
    expect([r.month?.unit_amount, r.year?.unit_amount]).toEqual([1900, 19000]);
  });
  it("normal price is 29/290", async () => {
    const { pickPrices } = await import("./stripe-app");
    const r = pickPrices(list, { month: 2900, year: 29000 });
    expect([r.month?.unit_amount, r.year?.unit_amount]).toEqual([2900, 29000]);
  });
  it("a missing price gives null, not another group's price", async () => {
    const { pickPrices } = await import("./stripe-app");
    expect(pickPrices(list, { month: 3900, year: 39000 })).toEqual({ month: null, year: null });
  });
});
