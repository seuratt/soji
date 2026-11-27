import { describe, expect, it } from "vitest";
import { hasAnswers, initialStep, parsePrefsNumbers } from "./onboarding-v2";

describe("initialStep", () => {
  it("uses a valid ?step=", () => {
    expect(initialStep("?step=3", 0)).toBe(3);
    expect(initialStep("step=5", 4)).toBe(5);
  });
  it("ignores junk and resumes from the stored progress", () => {
    expect(initialStep("?step=9", 2)).toBe(3);
    expect(initialStep("?step=abc", 1)).toBe(2);
    expect(initialStep("?step=0", 0)).toBe(1);
    expect(initialStep("?step=-1", 3)).toBe(4);
    expect(initialStep(null, 0)).toBe(1);
  });
  it("starts again at 1 when finished or invalid", () => {
    expect(initialStep(null, 5)).toBe(1);
    expect(initialStep(null, -2)).toBe(1);
    expect(initialStep(null, 2.5)).toBe(1);
  });
});

describe("parsePrefsNumbers", () => {
  it("empty means not answered", () => {
    expect(parsePrefsNumbers("", "")).toEqual({ minHourlyUsd: null, hoursPerWeek: null, errors: {} });
  });
  it("accepts whole numbers within the profile limits", () => {
    expect(parsePrefsNumbers("25", "20")).toEqual({ minHourlyUsd: 25, hoursPerWeek: 20, errors: {} });
    expect(parsePrefsNumbers(" 1 000 ", "80").minHourlyUsd).toBe(1000);
  });
  it("refuses out of range, decimals and text", () => {
    expect(parsePrefsNumbers("1001", "").errors.minHourlyUsd).toBe("rate");
    expect(parsePrefsNumbers("", "0").errors.hoursPerWeek).toBe("hours");
    expect(parsePrefsNumbers("", "81").errors.hoursPerWeek).toBe("hours");
    expect(parsePrefsNumbers("12,5", "").errors.minHourlyUsd).toBe("integer");
    expect(parsePrefsNumbers("", "7.5").errors.hoursPerWeek).toBe("integer");
    expect(parsePrefsNumbers("abc", "").errors.minHourlyUsd).toBe("rate");
    expect(parsePrefsNumbers("-5", "").errors.minHourlyUsd).toBe("rate");
  });
});

describe("hasAnswers", () => {
  const base = { roles: ["a"], field: null, rate: "", hours: "", country: "PT", languages: 1 };
  it("is false when nothing changed", () => {
    expect(hasAnswers({ ...base, file: false, draft: false }, base)).toBe(false);
  });
  it("is true for any change", () => {
    expect(hasAnswers({ ...base, file: true, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, roles: ["a", "b"], file: false, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, country: "ES", file: false, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, languages: 2, file: false, draft: false }, base)).toBe(true);
  });
});
