import { describe, expect, it } from "vitest";
import { duplicateLanguageIndex, hasAnswers, initialStep, nextFreeLanguage, onboardingStepAllowed, parsePrefsNumbers } from "./onboarding-v2";

describe("initialStep", () => {
  it("uses a valid ?step= up to the furthest step reached", () => {
    expect(initialStep("?step=3", 2)).toBe(3);
    expect(initialStep("step=5", 4)).toBe(5);
    expect(initialStep("?step=2", 4)).toBe(2);
  });
  it("clamps a ?step= beyond the progress (QA M1)", () => {
    expect(initialStep("?step=5", 0)).toBe(1);
    expect(initialStep("?step=4", 1)).toBe(2);
  });
  it("allows any step once finished", () => {
    expect(initialStep("?step=4", 5)).toBe(4);
    expect(initialStep(null, 5)).toBe(1);
  });
  it("ignores junk and resumes from the stored progress", () => {
    expect(initialStep("?step=9", 2)).toBe(3);
    expect(initialStep("?step=abc", 1)).toBe(2);
    expect(initialStep("?step=0", 0)).toBe(1);
    expect(initialStep("?step=-1", 3)).toBe(4);
    expect(initialStep(null, 0)).toBe(1);
    expect(initialStep(null, -2)).toBe(1);
    expect(initialStep(null, 2.5)).toBe(1);
  });
});

describe("onboardingStepAllowed (server)", () => {
  it("moves forward by one or two", () => {
    expect(onboardingStepAllowed(1, 0)).toBe(true);
    expect(onboardingStepAllowed(2, 0)).toBe(true);
    expect(onboardingStepAllowed(5, 4)).toBe(true);
  });
  it("refuses jumps, going back and junk", () => {
    expect(onboardingStepAllowed(5, 0)).toBe(false);
    expect(onboardingStepAllowed(3, 0)).toBe(false);
    expect(onboardingStepAllowed(2, 3)).toBe(false);
    expect(onboardingStepAllowed(3, 3)).toBe(false);
    expect(onboardingStepAllowed(6, 5)).toBe(false);
    expect(onboardingStepAllowed(1.5, 0)).toBe(false);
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
  const base = { roles: ["a"], field: null, rate: "", hours: "", country: "PT", languages: "en:B2" };
  it("is false when nothing changed", () => {
    expect(hasAnswers({ ...base, file: false, draft: false }, base)).toBe(false);
  });
  it("is true for any change, including a changed language or level", () => {
    expect(hasAnswers({ ...base, file: true, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, roles: ["a", "b"], file: false, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, country: "ES", file: false, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, languages: "en:C1", file: false, draft: false }, base)).toBe(true);
    expect(hasAnswers({ ...base, languages: "pt:B2", file: false, draft: false }, base)).toBe(true);
  });
});

describe("languages (QA I1)", () => {
  it("nextFreeLanguage picks the first option not chosen", () => {
    expect(nextFreeLanguage(["en"], ["en", "pt", "es"])).toBe("pt");
    expect(nextFreeLanguage([], ["en", "pt"])).toBe("en");
    expect(nextFreeLanguage(["EN", "pt"], ["en", "pt"])).toBeNull();
  });
  it("duplicateLanguageIndex finds the first repeat", () => {
    expect(duplicateLanguageIndex([{ code: "en" }, { code: "pt" }])).toBe(-1);
    expect(duplicateLanguageIndex([{ code: "en" }, { code: "pt" }, { code: "EN" }])).toBe(2);
  });
});
