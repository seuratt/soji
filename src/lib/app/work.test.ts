import { describe, expect, it } from "vitest";
import { incomeFrom, suggestWork, workSchema } from "./work";

describe("work (spec 2026-11-12 §5)", () => {
  it("income from hours, tasks or a fixed amount", () => {
    expect(incomeFrom({ payType: "HOURLY", rateCents: 2550 }, { hours: 10 })).toBe(255);
    expect(incomeFrom({ payType: "TASK", rateCents: 120 }, { tasks: 35 })).toBe(42);
    expect(incomeFrom({ payType: "FIXED", rateCents: 150000 }, {})).toBe(1500);
    expect(incomeFrom({ payType: "HOURLY", rateCents: null }, { hours: 3 })).toBeNull();
    expect(incomeFrom({ payType: "HOURLY", rateCents: 2000 }, {})).toBeNull();
  });
  it("suggests a work only on a single clear match", () => {
    const works = [
      { id: "a", title: "AI Rater", company: "Outlier" },
      { id: "b", title: "Translator", company: "Acme" },
    ];
    expect(suggestWork({ project: "ai rater", platform: null }, works)?.id).toBe("a");
    expect(suggestWork({ project: null, platform: "Outlier" }, works)?.id).toBe("a");
    expect(suggestWork({ project: "Something", platform: "Other" }, works)).toBeNull();
    expect(suggestWork({ project: "AI Rater", platform: "Acme" }, works)).toBeNull();
  });
  it("validates input", () => {
    expect(workSchema.safeParse({ title: "" }).success).toBe(false);
    expect(workSchema.parse({ title: "X" })).toMatchObject({ payType: "HOURLY", status: "ACTIVE", currency: "USD" });
    expect(workSchema.safeParse({ title: "X", currency: "XXX" }).success).toBe(false);
  });
});
