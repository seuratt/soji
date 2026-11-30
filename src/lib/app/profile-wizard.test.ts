import { describe, expect, it } from "vitest";
import { type Equipment, type Experience, asEquipment, asTitles, asWorkTypes, goalsOf, mainGoal, mainWorkType, weekStart, profileHints, setupDone, todayNudge } from "./profile-wizard";
import { GOALS, levelGap, situationTip, titleLevel, SENIORITY, EDUCATION, SITUATIONS, SEARCHING, NOTICE, COMPANY_SIZES } from "./profile-wizard";
import { companySizeFit } from "./jobs-feed";
import { fitOrder } from "./for-you-pick";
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
      // APP-546 C.
      expect(Object.keys(w.seniority.options)).toEqual([...SENIORITY]);
      expect(Object.keys(w.education.options)).toEqual([...EDUCATION]);
      expect(Object.keys(w.situation.options)).toEqual([...SITUATIONS]);
      expect(Object.keys(w.situation.searching)).toEqual([...SEARCHING]);
      expect(Object.keys(w.avail.notice)).toEqual([...NOTICE]);
      expect(Object.keys(w.company.options)).toEqual([...COMPANY_SIZES]);
      expect(Object.keys(w.pay.kind)).toHaveLength(4);
      expect(Object.keys(w.tips).sort()).toEqual(["employed", "longSearch", "returning", "student", "unemployed"]);
      // Accessibility copy promises privacy (backed: stored only on the person's profile, never in shared data).
      expect(w.access.body.length).toBeGreaterThan(10);
    }
  });
});

describe("APP-546 C · panel hints (posting words, facts, title)", () => {
  const none = { experience: null, equipment: null };
  it("degree only when required and above the person's level", () => {
    expect(profileHints("A bachelor's degree is required.", { ...none, education: "secondary" }).map((h) => h.kind)).toEqual(["degree"]);
    expect(profileHints("A bachelor's degree is required.", { ...none, education: "master" })).toEqual([]);
    expect(profileHints("Licenciatura obrigatória.", { ...none, education: "vocational" })[0]).toEqual({ kind: "degree", asks: "bachelor", have: "vocational" });
    expect(profileHints("Nice to have: a degree in anything.", { ...none, education: "secondary" })).toEqual([]);
    expect(profileHints("A bachelor's degree is required.", none)).toEqual([]);
  });
  it("weekends / nights only when required and not ticked", () => {
    expect(profileHints("Availability on weekends is required.", { ...none, schedules: [] }).map((h) => h.kind)).toEqual(["weekends"]);
    expect(profileHints("Availability on weekends is required.", { ...none, schedules: ["weekends"] })).toEqual([]);
    expect(profileHints("Night shifts required.", { ...none, schedules: null })).toEqual([]);
    expect(profileHints("We are closed on weekends.", { ...none, schedules: [] })).toEqual([]);
  });
  it("immediate start vs a later start or notice period", () => {
    expect(profileHints("Start immediately.", { ...none, startWhen: "month" }).map((h) => h.kind)).toEqual(["startNow"]);
    expect(profileHints("Start immediately.", { ...none, startWhen: "now" })).toEqual([]);
    expect(profileHints("Início imediato.", { ...none, startWhen: "now", notice: "m2" }).map((h) => h.kind)).toEqual(["startNow"]);
  });
  it("hours: the role's minimum above the person's hours", () => {
    expect(profileHints("", { ...none, hoursPerWeek: 10 }, { hoursPerWeek: "20-30" })).toEqual([{ kind: "hours", asks: 20, have: 10 }]);
    expect(profileHints("", { ...none, hoursPerWeek: 25 }, { hoursPerWeek: "20-30" })).toEqual([]);
  });
  it("level: junior on a senior title, senior on an internship; nothing when the title does not say", () => {
    expect(titleLevel("Senior Product Designer")).toBe("senior");
    expect(titleLevel("Estágio em Marketing")).toBe("junior");
    expect(titleLevel("Product Designer")).toBeNull();
    expect(profileHints("", { ...none, seniority: "junior" }, { title: "Senior Engineer" })).toEqual([{ kind: "level", asks: "senior", have: "junior" }]);
    expect(profileHints("", { ...none, seniority: "lead" }, { title: "Marketing Intern" })).toEqual([{ kind: "level", asks: "junior", have: "lead" }]);
    expect(profileHints("", { ...none, seniority: "mid" }, { title: "Senior Engineer" })).toEqual([]);
    expect(levelGap("Senior Engineer", "intern")).toBe(true);
    expect(levelGap("Senior Engineer", null)).toBe(false);
  });
  it("inclusive note only for people who asked for it", () => {
    expect(profileHints("We offer reasonable accommodations during the interview process.", { ...none, inclusive: true }).map((h) => h.kind)).toEqual(["inclusive"]);
    expect(profileHints("We offer reasonable accommodations during the interview process.", { ...none, inclusive: false })).toEqual([]);
  });
});

describe("APP-546 C · Hoje tip and ordering", () => {
  it("situation tip: six months searching first", () => {
    expect(situationTip("employed", "m6p")).toBe("longSearch");
    expect(situationTip("student", "new")).toBe("student");
    expect(situationTip(null, null)).toBeNull();
  });
  it("company kind: Tech & Startups for startups/scale-ups, platforms for established; no preference = no effect", () => {
    expect(companySizeFit("tech", ["startup"])).toBe(true);
    expect(companySizeFit("soji", ["startup"])).toBe(false);
    expect(companySizeFit("soji", ["established"])).toBe(true);
    expect(companySizeFit("tech", [])).toBeNull();
    expect(companySizeFit("tech", ["startup", "scaleup", "established"])).toBeNull();
  });
  it("fits with a pay or level note go after the others; the preferred company kind before the score (within a band)", () => {
    const base = { score: 97, typeRank: 0 as const, avoided: false, fit: null };
    expect(fitOrder({ ...base, payLow: true }, { ...base, score: 86 })).toBeGreaterThan(0);
    expect(fitOrder({ ...base, levelGap: true }, { ...base, score: 86 })).toBeGreaterThan(0);
    // APP-551 (Lead, QA I2): after band and notes, the % and then the newest; the company kind no longer reorders.
    expect(fitOrder({ ...base, sizeFit: false }, { ...base, score: 86, sizeFit: true })).toBeLessThan(0);
    expect(fitOrder({ ...base, createdAt: "2026-11-01" }, { ...base, createdAt: "2026-11-02" })).toBeGreaterThan(0);
    // APP-551: a higher band always comes first, with or without notes.
    expect(fitOrder({ ...base, payLow: true }, { ...base, score: 84 })).toBeLessThan(0);
  });
});

describe("APP-546 QA I2 · degree note only for a hard requirement with no alternative", () => {
  const p = { experience: null, equipment: null, education: "secondary" as const };
  const kinds = (t: string) => profileHints(t, p).map((h) => h.kind);
  it.each([
    ["Requirements: Bachelor's degree in Computer Science is required.", true],
    ["Licenciatura obrigatória em Engenharia.", true],
    ["Se requiere grado universitario en Economía.", true],
    ["Master's degree required.", true],
    // QA false positives (local postings).
    ["Minimum qualifications: Bachelor's degree or equivalent practical experience. 5 years of experience required.", false],
    ["Requirements: Bachelor's degree in Engineering, or equivalent experience.", false],
    ["Required: BSc in a technical field or an equivalent combination of education and experience.", false],
    ["Requirements:\n- 3+ years in sales\n- Master's degree is a plus", false],
    ["Bachelor's degree preferred; must have 2 years of support experience.", false],
    ["Nice to have: a university degree. Must be fluent in English.", false],
    ["Requisitos: licenciatura ou experiência equivalente.", false],
    ["Requisitos: Mestrado valorizado. Experiência obrigatória em vendas.", false],
    ["Requisitos: titulación universitaria o experiencia equivalente.", false],
    ["Se requiere experiencia; grado universitario preferible.", false],
  ])("%s → %s", (text, note) => {
    expect(kinds(text).includes("degree")).toBe(note);
  });
});

describe("APP-546 QA I3 · level only from explicit words in the role position", () => {
  it.each([
    ["Senior Product Designer", "senior"],
    ["Sr. Data Engineer", "senior"],
    ["Staff Software Engineer", "senior"],
    ["Principal Engineer", "senior"],
    ["Lead Developer", "senior"],
    ["Tech Lead, Payments", "senior"],
    ["Engineering Lead", "senior"],
    ["Head of Marketing", "senior"],
    ["Director of Engineering", "senior"],
    ["Junior Copywriter", "junior"],
    ["Estágio em Marketing", "junior"],
    ["Software Engineering Intern", "junior"],
    ["Graduate Engineer", "junior"],
    // QA false positives: not a level.
    ["Staff Accountant", null],
    ["Lead Generation Strategy and Operations", null],
    ["Lead Generation Specialist", null],
    ["Principal Consultant", null],
    ["Customer Success Manager", null],
    ["Senior Living Community Assistant", null],
    ["Graduate Teaching Assistant", null],
    ["International Sales Representative", null],
    ["Sales Lead Generator", null],
  ])("%s → %s", (title, level) => {
    expect(titleLevel(title)).toBe(level);
  });
  it("when unsure, no note and no reordering", () => {
    expect(levelGap("Staff Accountant", "intern")).toBe(false);
    expect(levelGap("Lead Generation Strategy and Operations", "junior")).toBe(false);
    expect(profileHints("", { experience: null, equipment: null, seniority: "junior" }, { title: "Staff Accountant" })).toEqual([]);
  });
});

describe("APP-546 QA M6 · inclusive note only for explicit offers to adapt the process", () => {
  const kinds = (t: string) => profileHints(t, { experience: null, equipment: null, inclusive: true }).map((h) => h.kind);
  it.each([
    ["Please let us know if you need any adjustments during the interview process.", true],
    ["We offer accommodations during the interview process.", true],
    ["We are a Disability Confident employer.", true],
    ["Podemos fazer adaptações no processo de seleção: diz-nos o que precisas.", true],
    ["Ofrecemos adaptaciones durante el proceso de selección.", true],
    // Generic EEO boilerplate: no note.
    ["We are an equal opportunity employer and provide reasonable accommodation to qualified individuals with disabilities.", false],
    ["Company X will provide reasonable accommodations for qualified individuals with disabilities in job application procedures.", false],
    ["All qualified applicants will receive consideration without regard to disability.", false],
  ])("%s → %s", (text, note) => {
    expect(kinds(text).includes("inclusive")).toBe(note);
  });
});
