import { describe, expect, it } from "vitest";
import { sessionsWithMetric } from "./clarity";

describe("sessionsWithMetric", () => {
  it("is the share of the measured sessions that showed the behaviour, not all of them", () => {
    expect(sessionsWithMetric({ sessionsCount: "169", sessionsWithMetricPercentage: "12.4" })).toBe(21);
    expect(sessionsWithMetric({ sessionsCount: "169", sessionsWithMetricPercentage: "0" })).toBe(0);
    expect(sessionsWithMetric({ sessionsCount: "169", sessionsWithMetricPercentage: "100" })).toBe(169);
  });
  it("copes with missing, out-of-range or non-numeric values", () => {
    expect(sessionsWithMetric({})).toBe(0);
    expect(sessionsWithMetric({ sessionsCount: "50", sessionsWithMetricPercentage: "250" })).toBe(50);
    expect(sessionsWithMetric({ sessionsCount: "50", sessionsWithMetricPercentage: "-3" })).toBe(0);
    expect(sessionsWithMetric({ sessionsCount: "x", sessionsWithMetricPercentage: "10" })).toBe(0);
  });
});
