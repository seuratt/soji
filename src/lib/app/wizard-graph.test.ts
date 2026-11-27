import { describe, expect, it } from "vitest";
import { DONE, firstStepOf, fromLegacyStep, initialStep, legacyOnboarding, nextStep, prevStep, progressAllowed, sectionProgress, stepsDone, storedProgress, visibleSteps, type WizardAnswers } from "./wizard-graph";

const none: WizardAnswers = { goals: [], workTypes: [] };
const many: WizardAnswers = { goals: ["extra", "fulltime"], workTypes: ["fulltime", "hourly"] };
const fulltimeOnly: WizardAnswers = { goals: ["fulltime"], workTypes: ["fulltime"] };

describe("APP-546 step graph: conditions", () => {
  it("principal steps only with more than one pick; hourly steps only for hourly or unset", () => {
    expect(visibleSteps(none)).toEqual(["cv", "goals", "workTypes", "roles", "sectors", "languages", "country", "workplace", "remote", "nationality", "workAuth", "remoteAbroad", "experience", "availability", "rate", "equipment", "result"]);
    expect(visibleSteps(many)).toContain("goalMain");
    expect(visibleSteps(many)).toContain("workTypeMain");
    expect(visibleSteps(fulltimeOnly)).not.toContain("rate");
    expect(visibleSteps(fulltimeOnly)).not.toContain("equipment");
    expect(visibleSteps(fulltimeOnly)).not.toContain("goalMain");
  });
  it("next/prev follow the visible steps", () => {
    expect(nextStep(null, none)).toBe("cv");
    expect(nextStep("goals", none)).toBe("workTypes");
    expect(nextStep("goals", many)).toBe("goalMain");
    expect(nextStep("availability", fulltimeOnly)).toBe("result");
    expect(nextStep("result", none)).toBeNull();
    expect(prevStep("workTypes", many)).toBe("goalMain");
    expect(prevStep("cv", none)).toBeNull();
    expect(firstStepOf("conditions", fulltimeOnly)).toBe("availability");
  });
});

describe("APP-546 resume and ?step", () => {
  it("resumes after the stored step; ?step only up to the next one (any once done)", () => {
    expect(initialStep(null, null, none)).toBe("cv");
    expect(initialStep(null, "goals", none)).toBe("workTypes");
    expect(initialStep("?step=languages", "goals", none)).toBe("workTypes");
    expect(initialStep("?step=cv", "sectors", none)).toBe("cv");
    expect(initialStep("?step=goalMain", "sectors", none)).toBe("languages"); // not visible for this person
    expect(initialStep("?step=junk", "goals", none)).toBe("workTypes");
    expect(initialStep(null, DONE, none)).toBe("cv");
    expect(initialStep("?step=result", DONE, none)).toBe("result");
  });
  it("APP-544 accounts resume from their old counter", () => {
    expect(fromLegacyStep(0)).toBeNull();
    expect(fromLegacyStep(3)).toBe("roles");
    expect(fromLegacyStep(5)).toBe("country");
    expect(fromLegacyStep(10)).toBe(DONE);
    expect(storedProgress({ wizardAt: null, wizardStep: 4 })).toBe("languages");
    expect(storedProgress({ wizardAt: "sectors", wizardStep: 10 })).toBe("sectors");
    expect(storedProgress({ wizardAt: "bogus", wizardStep: 0 })).toBeNull();
  });
});

describe("APP-546 server progress rule", () => {
  it("forward only, at most two visible steps", () => {
    expect(progressAllowed("cv", null, none)).toBe(true);
    expect(progressAllowed("goals", null, none)).toBe(true);
    expect(progressAllowed("workTypes", null, none)).toBe(false);
    expect(progressAllowed("cv", "goals", none)).toBe(false);
    expect(progressAllowed("goalMain", "goals", none)).toBe(false); // invisible for this person
    expect(progressAllowed("workTypes", "goals", many)).toBe(true); // goalMain + workTypes = 2
    expect(progressAllowed("roles", "goals", many)).toBe(false);
    expect(progressAllowed("bogus", null, none)).toBe(false);
  });
  it('"done" only when the result step is within reach', () => {
    expect(progressAllowed(DONE, "result", none)).toBe(true);
    expect(progressAllowed(DONE, "equipment", none)).toBe(true);
    expect(progressAllowed(DONE, "availability", none)).toBe(false);
    expect(progressAllowed(DONE, "availability", fulltimeOnly)).toBe(true);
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
    expect(stepsDone(null, none)).toEqual({ done: 0, total: 17 });
    expect(stepsDone("goals", none)).toEqual({ done: 2, total: 17 });
    expect(stepsDone(DONE, fulltimeOnly)).toEqual({ done: 15, total: 15 });
  });
  it("onboardingStep follows (3 roles, 4 country, 5 done) and never goes down", () => {
    expect(legacyOnboarding("goals", 0)).toBe(0);
    expect(legacyOnboarding("roles", 0)).toBe(3);
    expect(legacyOnboarding("experience", 3)).toBe(4);
    expect(legacyOnboarding(DONE, 4)).toBe(5);
    expect(legacyOnboarding("goals", 5)).toBe(5);
  });
});

describe("APP-546 B · section 3 branches", () => {
  const base = { goals: [] as string[], workTypes: [] as never[] };
  it("remote questions with remote or nothing picked; cities only for hybrid / on-site", () => {
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"] })).not.toContain("remote");
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"] })).not.toContain("remoteAbroad");
    expect(visibleSteps({ ...base, workplaces: ["ONSITE"] })).toContain("cities");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE"] })).toContain("remote");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE"] })).not.toContain("cities");
    expect(visibleSteps({ ...base, workplaces: ["REMOTE", "HYBRID"] })).toEqual(expect.arrayContaining(["remote", "cities", "remoteAbroad"]));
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
    expect(nextStep("workAuth", { ...base, workplaces: ["ONSITE"], cities: [lisbon], country: "PT" })).toBe("experience");
  });
  it("legacy APP-544 progress still resumes (new steps sit after country)", () => {
    expect(nextStep("country", base)).toBe("workplace");
    expect(nextStep("workplace", { ...base, workplaces: ["ONSITE"] })).toBe("cities");
  });
});
