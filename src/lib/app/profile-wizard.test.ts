import { describe, expect, it } from "vitest";
import { type Equipment, type Experience, asEquipment, weekStart, initialWizardStep, legacyOnboardingStep, profileHints, setupDone, todayNudge, wizardStepAllowed, WIZARD_STEPS } from "./profile-wizard";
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

describe("APP-544 job panel hints (QA I2: context, no false positives)", () => {
  const none: { experience: Experience | null; equipment: Equipment[] | null } = { experience: null, equipment: [] };
  const kinds = (text: string, p = none) => profileHints(text, p).map((h) => (h.kind === "years" ? `years:${h.asks}` : h.kind));
  it.each([
    // true positives (pt / en / es)
    ["A headset with a microphone is required.", ["headset"]],
    ["You will need your own computer and stable internet.", ["laptop", "internet"]],
    ["Webcam obrigatória para as reuniões.", ["webcam"]],
    ["Precisas de auscultadores com microfone.", ["headset"]],
    ["Requisitos: computador próprio e internet estável.", ["laptop", "internet"]],
    ["Necesitas auriculares y una conexión estable.", ["internet", "headset"]],
    ["Se requiere cámara web.", ["webcam"]],
    // false positives from QA and similar
    ["Câmara Municipal de Lisboa procura tradutores.", []],
    ["Conhecimentos de computador e Office.", []],
    ["Our microphone review project (no equipment needed beyond your phone)", []],
    ["Não é necessário webcam.", []],
    ["We record podcasts with our own headset studio.", []],
    ["Laptop provided by the company.", []],
  ] as [string, string[]][])("%s", (text, want) => {
    expect(kinds(text)).toEqual(want);
  });
  it.each([
    ["Contrato de 2 anos; experiência não necessária.", "lt1", []],
    ["Minimum 4 years of experience in QA.", "y1_3", ["years:4"]],
    ["4+ years of relevant experience", "y1_3", ["years:4"]],
    ["2+ years of experience", "y1_3", []],
    ["Pelo menos 5 anos de experiência em tradução.", "y1_3", ["years:5"]],
    ["Experiencia: al menos 3 años", "lt1", ["years:3"]],
    ["10+ years in Microsoft Office", "y1_3", []],
    ["3 años de experiencia", "y3_5", []],
  ] as [string, Experience, string[]][])("years: %s (%s)", (text, have, want) => {
    expect(kinds(text, { experience: have, equipment: null })).toEqual(want);
  });
  it("nothing when the person did not answer (null); [] = has none of them", () => {
    expect(profileHints("Headset required.", { experience: null, equipment: null })).toEqual([]);
    expect(kinds("Headset required.", { experience: null, equipment: ["headset"] })).toEqual([]);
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

describe("APP-544 week start (QA M1)", () => {
  it("Monday of the week, across months", () => {
    expect(weekStart("2026-11-27")).toBe("2026-11-23");
    expect(weekStart("2026-11-23")).toBe("2026-11-23");
    expect(weekStart("2026-11-29")).toBe("2026-11-23");
    expect(weekStart("2026-12-02")).toBe("2026-11-30");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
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
