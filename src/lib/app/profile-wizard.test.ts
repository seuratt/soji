import { describe, expect, it } from "vitest";
import { type Equipment, type Experience, asEquipment, asTitles, asWorkTypes, goalsOf, mainGoal, mainWorkType, weekStart, profileHints, setupDone, todayNudge } from "./profile-wizard";
import { GOALS } from "./profile-wizard";
import { STEP_IDS } from "./wizard-graph";
import { forYouCandidates, pickForYou } from "./for-you-pick";
import { WIZARD_V2_COPY } from "./copy-wizard-v2";

describe("APP-546 set-up done", () => {
  it("done with the adaptive wizard, the APP-544 counter (no wizardAt) or the older onboarding", () => {
    expect(setupDone({ wizardAt: "done", wizardStep: 3, onboardingStep: 0 })).toBe(true);
    expect(setupDone({ wizardStep: 10, onboardingStep: 0 })).toBe(true);
    expect(setupDone({ wizardStep: 0, onboardingStep: 5 })).toBe(true);
    expect(setupDone({ wizardStep: 9, onboardingStep: 4 })).toBe(false);
    // Once wizardAt is set, only "done" counts (the completed count can pass 10 on longer paths).
    expect(setupDone({ wizardAt: "sectors", wizardStep: 12, onboardingStep: 3 })).toBe(false);
  });
});

describe("APP-546 answers (compat with APP-544)", () => {
  it("goals: the list, else the old single goal; the principal must be one of them", () => {
    expect(goalsOf({ goal: "extra" })).toEqual(["extra"]);
    // APP-546 B: the APP-544 value "fulltime" reads as "stable".
    expect(goalsOf({ goals: ["fulltime", "extra", "rich"], goal: "switch" })).toEqual(["stable", "extra"]);
    expect(mainGoal({ goals: ["stable", "extra"], goalMain: "extra" })).toBe("extra");
    expect(mainGoal({ goals: ["stable", "extra"], goalMain: "switch" })).toBe("stable");
    expect(goalsOf({ goal: "fulltime" })).toEqual(["stable"]);
    expect(goalsOf({ goals: ["first", "abroad", "return", "grow"] })).toEqual(["first", "abroad", "return", "grow"]);
    expect(mainGoal({ goal: "explore" })).toBe("explore");
    expect(mainGoal(null)).toBeNull();
  });
  it("work types: principal only when it is one of them; a single type is its own principal", () => {
    expect(mainWorkType({ workTypes: ["hourly"] })).toBe("hourly");
    expect(mainWorkType({ workTypes: ["hourly", "fulltime"] })).toBeNull();
    expect(mainWorkType({ workTypes: ["hourly", "fulltime"], workTypeMain: "fulltime" })).toBe("fulltime");
    expect(mainWorkType({ workTypes: ["hourly"], workTypeMain: "fulltime" })).toBe("hourly");
    expect(asWorkTypes(["fulltime", "x", "fulltime"])).toEqual(["fulltime"]);
  });
  it("titles: trimmed, unique, capped at 5 and 60 characters", () => {
    expect(asTitles([" Designer ", "Designer", "", 3, "a".repeat(80), "b", "c", "d", "e"])).toEqual(["Designer", "a".repeat(60), "b", "c", "d"]);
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
    expect(todayNudge("stable", "later", 0)).toEqual({ line: "stable", applyTask: false, target: 3 });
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

describe("APP-544/546 copy", () => {
  it("names every step and section and every option in each locale", () => {
    for (const w of Object.values(WIZARD_V2_COPY)) {
      expect(Object.keys(w.stepTitles).sort()).toEqual([...STEP_IDS].sort());
      expect(Object.keys(w.sections)).toHaveLength(6);
      expect(Object.keys(w.workTypes.options)).toHaveLength(4);
      expect(Object.keys(w.sectors.options)).toHaveLength(13);
      expect(Object.keys(w.goal.options)).toHaveLength(8);
      expect(Object.keys(w.today).sort()).toEqual([...GOALS, "now"].sort());
      expect(Object.keys(w.reasons)).toHaveLength(8);
      expect(Object.keys(w.where.workplace.options)).toHaveLength(3);
      expect(Object.keys(w.equip.options)).toHaveLength(4);
      expect(w.result.trialMeta).not.toMatch(/cancel/i);
    }
  });
});
