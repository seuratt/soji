import { describe, expect, it } from "vitest";
import { asEquipment, initialWizardStep, legacyOnboardingStep, profileHints, setupDone, todayNudge, wizardStepAllowed, WIZARD_STEPS } from "./profile-wizard";
import { forYouCandidates, pickForYou } from "./for-you-pick";
import { WIZARD_V2_COPY } from "./copy-wizard-v2";

describe("APP-544 wizard steps", () => {
  it("resumes after the last completed screen and clamps ?step to the furthest reached", () => {
    expect(initialWizardStep(null, 0)).toBe(1);
    expect(initialWizardStep(null, 4)).toBe(5);
    expect(initialWizardStep("?step=9", 2)).toBe(3);
    expect(initialWizardStep("?step=2", 6)).toBe(2);
    expect(initialWizardStep("?step=10", WIZARD_STEPS)).toBe(10);
    expect(initialWizardStep(null, WIZARD_STEPS)).toBe(1);
    expect(initialWizardStep("?step=junk", 3)).toBe(4);
    expect(initialWizardStep("?step=11", 3)).toBe(4);
  });
  it("server rule: forward only, at most two screens at a time", () => {
    expect(wizardStepAllowed(1, 0)).toBe(true);
    expect(wizardStepAllowed(2, 0)).toBe(true);
    expect(wizardStepAllowed(3, 0)).toBe(false);
    expect(wizardStepAllowed(3, 3)).toBe(false);
    expect(wizardStepAllowed(10, 9)).toBe(true);
    expect(wizardStepAllowed(11, 10)).toBe(false);
    expect(wizardStepAllowed(1.5, 0)).toBe(false);
  });
  it("keeps onboardingStep in step and never lowers it", () => {
    expect(legacyOnboardingStep(2, 0)).toBe(0);
    expect(legacyOnboardingStep(3, 0)).toBe(3);
    expect(legacyOnboardingStep(5, 3)).toBe(4);
    expect(legacyOnboardingStep(10, 4)).toBe(5);
    expect(legacyOnboardingStep(2, 5)).toBe(5);
  });
  it("set-up is done with the wizard or the older onboarding", () => {
    expect(setupDone({ wizardStep: 10, onboardingStep: 0 })).toBe(true);
    expect(setupDone({ wizardStep: 0, onboardingStep: 5 })).toBe(true);
    expect(setupDone({ wizardStep: 9, onboardingStep: 4 })).toBe(false);
  });
});

describe("APP-544 job panel hints", () => {
  it("equipment: only what the posting asks and the person did not tick; nothing when unanswered", () => {
    const text = "You need a headset with a microphone and a stable internet connection. Webcam optional is not mentioned.";
    expect(profileHints(text, { experience: null, equipment: ["laptop", "internet"] }).map((h) => h.kind)).toEqual(["headset", "webcam"]);
    expect(profileHints(text, { experience: null, equipment: null })).toEqual([]);
    expect(profileHints("Precisas de auscultadores.", { experience: null, equipment: ["laptop"] }).map((h) => h.kind)).toEqual(["headset"]);
  });
  it("years: warns only when the posting asks for more than the bucket", () => {
    expect(profileHints("At least 4+ years of experience in QA.", { experience: "y1_3", equipment: null })).toEqual([{ kind: "years", asks: 4, have: "y1_3" }]);
    expect(profileHints("2+ years of experience", { experience: "y1_3", equipment: null })).toEqual([]);
    expect(profileHints("3 years of experience", { experience: "y1_3", equipment: null })).toEqual([]);
    expect(profileHints("3 years of experience", { experience: "y3_5", equipment: null })).toEqual([]);
    expect(profileHints("5+ years", { experience: "y5p", equipment: null })).toEqual([]);
    expect(profileHints("Mínimo 2 anos de experiência", { experience: "lt1", equipment: null })).toEqual([{ kind: "years", asks: 2, have: "lt1" }]);
    expect(profileHints("No experience needed", { experience: "lt1", equipment: null })).toEqual([]);
  });
  it("cleans equipment answers", () => {
    expect(asEquipment(["laptop", "laptop", "x", 3])).toEqual(["laptop"]);
    expect(asEquipment("laptop")).toEqual([]);
  });
});

describe("APP-544 Hoje nudge", () => {
  it("'now' asks for 3 applications this week until done", () => {
    expect(todayNudge("extra", "now", 1)).toEqual({ line: "now", applyTask: true, target: 3 });
    expect(todayNudge("extra", "now", 3).applyTask).toBe(false);
    expect(todayNudge("fulltime", "later", 0)).toEqual({ line: "fulltime", applyTask: false, target: 3 });
    expect(todayNudge(null, null, 0).line).toBeNull();
  });
});

describe("APP-544 count parity", () => {
  it("Para ti is the first 10 of the wizard's candidates", () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({ slug: `j${i}`, matched: i % 3 !== 0, score: 100 - i, elig: { status: i % 5 === 0 ? "no" : "ok" } }));
    const all = forYouCandidates(rows);
    expect(all.every((r) => r.matched && r.elig.status !== "no")).toBe(true);
    expect(pickForYou(rows).map((r) => r.slug)).toEqual(all.slice(0, 10).map((r) => r.slug));
  });
});

describe("APP-544 copy", () => {
  it("has 10 step names and every option in each locale", () => {
    for (const w of Object.values(WIZARD_V2_COPY)) {
      expect(w.steps).toHaveLength(WIZARD_STEPS);
      expect(Object.keys(w.goal.options)).toHaveLength(4);
      expect(Object.keys(w.equip.options)).toHaveLength(4);
      expect(w.result.trialMeta).not.toMatch(/cancel/i);
    }
  });
});
