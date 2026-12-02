import { describe, expect, it } from "vitest";
import { DONE, STEP_IDS, firstStepOf, moveWhy, remoteAbroadOn, fromLegacyStep, initialStep, legacyOnboarding, nextStep, prevStep, progressAllowed, sectionProgress, stepsDone, storedProgress, visibleSteps, type WizardAnswers } from "./wizard-graph";

const none: WizardAnswers = { goals: [], workTypes: [] };
const many: WizardAnswers = { goals: ["extra", "stable"], workTypes: ["fulltime", "hourly"] };
const fulltimeOnly: WizardAnswers = { goals: ["stable"], workTypes: ["fulltime"] };
/** Full-time, on-site only: no hourly projects, no remote work. */
const fulltimeOffice: WizardAnswers = { goals: ["stable"], workTypes: ["fulltime"], workplaces: ["ONSITE"] };
const hourlyOnly: WizardAnswers = { goals: ["extra"], workTypes: ["hourly"] };

describe("APP-546 step graph: conditions", () => {
  it("principal steps only with more than one pick; equipment for hourly or remote; company for employers", () => {
    expect(visibleSteps(none)).toEqual(["cv", "goals", "workTypes", "roles", "sectors", "languages", "workplace", "remote", "workAuth", "seniority", "skills", "situation", "pay", "availability", "equipment", "company", "access", "result"]);
    // The principal goal / kind are asked on the same screen (no extra step).
    expect(visibleSteps(many)).toEqual(visibleSteps({ ...many, goals: ["extra"], workTypes: ["fulltime", "hourly"] }));
    // Full-time and remote (nothing picked yet = may work remotely): equipment still matters.
    expect(visibleSteps(fulltimeOnly)).toContain("equipment");
    expect(visibleSteps(fulltimeOffice)).not.toContain("equipment");
    // Company size only for employers, never for hourly platforms only.
    expect(visibleSteps(hourlyOnly)).not.toContain("company");
    expect(visibleSteps(fulltimeOnly)).toContain("company");
    // Pay asks every kind picked (one screen); accessibility is optional but always offered.
    expect(visibleSteps(fulltimeOffice)).toEqual(expect.arrayContaining(["pay", "access", "seniority", "skills", "situation"]));
  });
  it("next/prev follow the visible steps", () => {
    expect(nextStep(null, none)).toBe("cv");
    expect(nextStep("goals", none)).toBe("workTypes");
    expect(nextStep("goals", many)).toBe("workTypes");
    expect(nextStep("availability", fulltimeOffice)).toBe("company");
    expect(nextStep("company", fulltimeOffice)).toBe("access");
    expect(nextStep("equipment", hourlyOnly)).toBe("access");
    expect(nextStep("result", none)).toBeNull();
    expect(prevStep("workTypes", many)).toBe("goals");
    expect(prevStep("cv", none)).toBeNull();
    expect(firstStepOf("conditions", fulltimeOnly)).toBe("pay");
    expect(firstStepOf("experience", none)).toBe("seniority");
  });
});

describe("APP-546 resume and ?step", () => {
  it("resumes after the stored step; ?step only up to the next one (any once done)", () => {
    expect(initialStep(null, null, none)).toBe("cv");
    expect(initialStep(null, "goals", none)).toBe("workTypes");
    expect(initialStep("?step=languages", "goals", none)).toBe("workTypes");
    expect(initialStep("?step=cv", "sectors", none)).toBe("cv");
    expect(initialStep("?step=cities", "sectors", none)).toBe("languages"); // not visible for this person
    expect(initialStep("?step=junk", "goals", none)).toBe("workTypes");
    expect(initialStep(null, DONE, none)).toBe("cv");
    expect(initialStep("?step=result", DONE, none)).toBe("result");
  });
  it("APP-544 accounts resume from their old counter", () => {
    expect(fromLegacyStep(0)).toBeNull();
    expect(fromLegacyStep(3)).toBe("roles");
    expect(fromLegacyStep(5)).toBe("languages");
    expect(fromLegacyStep(10)).toBe(DONE);
    expect(storedProgress({ wizardAt: null, wizardStep: 4 })).toBe("sectors");
    expect(storedProgress({ wizardAt: "sectors", wizardStep: 10 })).toBe("sectors");
    expect(storedProgress({ wizardAt: "bogus", wizardStep: 0 })).toBeNull();
    // Part C renamed two steps of parts A/B: an account saved there keeps its place.
    expect(storedProgress({ wizardAt: "experience", wizardStep: 0 })).toBe("seniority");
    expect(storedProgress({ wizardAt: "rate", wizardStep: 0 })).toBe("pay");
    expect(fromLegacyStep(8)).toBe("seniority");
    // The QA merge folded screens together: a saved step that no longer exists maps to the screen that holds the next question.
    expect(storedProgress({ wizardAt: "goalMain", wizardStep: 0 })).toBe("goals");
    expect(storedProgress({ wizardAt: "workTypeMain", wizardStep: 0 })).toBe("workTypes");
    expect(storedProgress({ wizardAt: "country", wizardStep: 0 })).toBe("languages");
    expect(nextStep(storedProgress({ wizardAt: "nationality", wizardStep: 0 }) as never, none)).toBe("workAuth");
    expect(nextStep(storedProgress({ wizardAt: "remoteAbroad", wizardStep: 0 }) as never, none)).toBe("seniority");
    expect(nextStep(storedProgress({ wizardAt: "education", wizardStep: 0 }) as never, none)).toBe("situation");
  });
});

describe("APP-546 server progress rule", () => {
  it("forward only, at most two visible steps", () => {
    expect(progressAllowed("cv", null, none)).toBe(true);
    expect(progressAllowed("goals", null, none)).toBe(true);
    expect(progressAllowed("workTypes", null, none)).toBe(false);
    expect(progressAllowed("cv", "goals", none)).toBe(false);
    expect(progressAllowed("cities", "workplace", none)).toBe(false); // invisible for this person
    expect(progressAllowed("roles", "goals", many)).toBe(true); // workTypes + roles = 2
    expect(progressAllowed("sectors", "goals", many)).toBe(false);
    expect(progressAllowed("bogus", null, none)).toBe(false);
  });
  it('"done" only when the result step is within reach', () => {
    expect(progressAllowed(DONE, "result", none)).toBe(true);
    expect(progressAllowed(DONE, "access", none)).toBe(true);
    expect(progressAllowed(DONE, "company", none)).toBe(false);
    expect(progressAllowed(DONE, "equipment", hourlyOnly)).toBe(false);
    expect(progressAllowed(DONE, DONE, none)).toBe(false);
  });
});

describe("APP-546 progress, estimate and legacy onboardingStep", () => {
  it("section position and remaining minutes", () => {
    const p = sectionProgress("workTypes", none);
    expect(p).toMatchObject({ section: 2, sections: 6, stepInSection: 2, stepsInSection: 4 });
    expect(p.remainingMinutes).toBeGreaterThan(1);
    expect(sectionProgress("result", none).remainingMinutes).toBe(1);
  });
  it("done/total count only visible steps", () => {
    expect(stepsDone(null, none)).toEqual({ done: 0, total: 18 });
    expect(stepsDone("goals", none)).toEqual({ done: 2, total: 18 });
    expect(stepsDone(DONE, fulltimeOffice)).toEqual({ done: visibleSteps(fulltimeOffice).length, total: visibleSteps(fulltimeOffice).length });
  });
  it("onboardingStep follows (3 roles, 4 country, 5 done) and never goes down", () => {
    expect(legacyOnboarding("goals", 0)).toBe(0);
    expect(legacyOnboarding("roles", 0)).toBe(3);
    expect(legacyOnboarding("seniority", 3)).toBe(4);
    expect(legacyOnboarding(DONE, 4)).toBe(5);
    expect(legacyOnboarding("goals", 5)).toBe(5);
  });
});

describe("APP-546 B · section 3 branches", () => {
  const base = { goals: [] as string[], workTypes: [] as never[] };
  it("remote questions with remote or nothing picked; cities only for hybrid / on-site", () => {
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"] })).not.toContain("remote");
    expect(remoteAbroadOn({ ...base, workplaces: ["ONSITE"] })).toBeNull();
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"] })).toContain("cities");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE"] })).toContain("remote");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE"] })).not.toContain("cities");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE", "HYBRID"] })).toEqual(expect.arrayContaining(["remote", "cities"]));
    expect(remoteAbroadOn({ ...base, workplaces: ["REMOTE", "HYBRID"] })).toBe("workAuth");
  });
  it("moving and visas only for goal 'abroad' or a city where the person cannot work", () => {
    expect(visibleSteps(base)).not.toContain("move");
    expect(visibleSteps({ ...base, goals: ["abroad"] })).toContain("move");
    const lisbon = { city: "Lisboa", country: "PT" };
    const berlin = { city: "Berlin", country: "DE" };
    const nyc = { city: "New York", country: "US" };
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"], cities: [lisbon], country: "PT" })).not.toContain("move");
    // An EU worker may move within the EU without visas: "EU" in the work countries covers Berlin.
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"], cities: [berlin], country: "PT", workCountries: ["EU"] })).not.toContain("move");
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"], cities: [nyc], country: "PT", workCountries: ["EU"] })).toContain("move");
    expect(nextStep("workAuth", { ...base, workplaces: ["ONSITE"], cities: [nyc], country: "PT" })).toBe("move");
    expect(nextStep("workAuth", { ...base, workplaces: ["ONSITE"], cities: [lisbon], country: "PT" })).toBe("seniority");
  });
  it("QA I1 · remote work for regions where the person may not work asks the move/visa step, with the contractor question", () => {
    // Brazilian developer: lives in Brazil, Brazilian, may work in Brazil; wants remote for US and EU companies.
    const br = { goals: ["stable"], workTypes: ["fulltime" as const], workplaces: ["REMOTE" as const], country: "BR", nationalities: ["BR"], workCountries: ["BR"], remoteScope: ["US", "EU"] };
    expect(nextStep("workAuth", br)).toBe("move");
    expect(moveWhy(br)).toBe("remote");
    expect(remoteAbroadOn(br)).toBe("move");
    // Remote for Brazil only, or anywhere ("worldwide"): no permit is missing.
    expect(visibleSteps({ ...br, remoteScope: ["BR"] })).not.toContain("move");
    expect(visibleSteps({ ...br, remoteScope: ["worldwide"] })).not.toContain("move");
    // A Portuguese citizen (EU) wanting EU remote: nothing missing.
    expect(visibleSteps({ ...br, country: "PT", nationalities: ["PT"], workCountries: ["EU"], remoteScope: ["EU", "DE"] })).not.toContain("move");
    // Nothing said yet about where they may work: no claim.
    expect(visibleSteps({ ...br, country: null, nationalities: [], workCountries: [] })).not.toContain("move");
    // On-site only: the remote scope does not count.
    expect(visibleSteps({ ...br, workplaces: ["ONSITE" as const], cities: [] })).not.toContain("move");
  });
  it("legacy APP-544 progress still resumes (new steps sit after languages)", () => {
    expect(nextStep("languages", base)).toBe("workplace");
    expect(nextStep("workplace", { ...base, workplaces: ["ONSITE"] })).toBe("cities");
  });
});

/**
 * Lead decision after the QA (27/11): 12–20 screens per person. The paths of the QA personas, measured on the graph
 * (the numbers go in the ticket log). Every combination stays at or under 20.
 */
describe("APP-546 · screens per persona (target ≤ 20)", () => {
  const personas: [string, WizardAnswers][] = [
    ["1 Freelancer PT, hourly AI projects, remote", { goals: ["extra"], workTypes: ["hourly"], workplaces: ["REMOTE"], country: "PT", nationalities: ["PT"], workCountries: ["EU"], remoteScope: ["worldwide"] }],
    ["2 Brazilian dev, full-time remote for US/EU", { goals: ["stable"], workTypes: ["fulltime"], workplaces: ["REMOTE"], country: "BR", nationalities: ["BR"], workCountries: ["BR"], remoteScope: ["US", "EU"] }],
    ["2b Same + goal other country", { goals: ["stable", "abroad"], workTypes: ["fulltime"], workplaces: ["REMOTE"], country: "BR", nationalities: ["BR"], workCountries: ["BR"], remoteScope: ["US", "EU"] }],
    ["3 Student, first internship, hybrid Lisbon/Porto", { goals: ["first"], workTypes: ["parttime"], workplaces: ["HYBRID"], cities: [{ city: "Lisboa", country: "PT" }, { city: "Porto", country: "PT" }], country: "PT", nationalities: ["PT"], workCountries: ["EU"] }],
    ["4 Parent returning, part-time remote", { goals: ["extra"], workTypes: ["parttime"], workplaces: ["REMOTE"], country: "PT", nationalities: ["PT"], workCountries: ["EU"], remoteScope: ["EU"] }],
    ["5 Senior designer EU, move anywhere, yearly salary", { goals: ["stable", "abroad"], workTypes: ["fulltime", "contract"], workplaces: ["REMOTE", "HYBRID"], cities: [{ city: "Toronto", country: "CA" }], country: "PT", nationalities: ["PT"], workCountries: ["EU"], remoteScope: ["worldwide"] }],
    ["6 Skips almost everything", { goals: [], workTypes: [] }],
    ["7 Worst case: every branch", { goals: ["stable", "abroad"], workTypes: ["fulltime", "hourly"], workplaces: ["REMOTE", "HYBRID"], cities: [{ city: "New York", country: "US" }], country: "BR", nationalities: ["BR"], workCountries: ["BR"], remoteScope: ["US"] }],
  ];
  it.each(personas)("%s", (_name, a) => {
    const n = visibleSteps(a).length;
    expect(n).toBeGreaterThanOrEqual(12);
    expect(n).toBeLessThanOrEqual(20);
  });
  it("every step id is reachable by some persona", () => {
    const seen = new Set(personas.flatMap(([, a]) => visibleSteps(a)));
    expect(STEP_IDS.filter((id) => !seen.has(id))).toEqual([]);
  });
});

describe("APP-553 round 3 · the visa invite opens the workAuth step directly", () => {
  it("?step=workAuth opens it before the progress reaches it; other steps still resume", () => {
    expect(initialStep("?step=workAuth", null, none)).toBe("workAuth");
    expect(initialStep("?step=pay", null, none)).toBe("cv");
  });
});
