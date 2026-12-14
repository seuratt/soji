import { describe, expect, it } from "vitest";
import { applyAppWizardPath, wizardJobDonePath, APPLY_APP_SIGNUP_SRC } from "./apply-app-entry";

const fresh = { signupSrc: APPLY_APP_SIGNUP_SRC, wizardAt: null, wizardStep: 0, onboardingStep: 0 };

describe("apply-app sign-ups: wizard first, then the job", () => {
  it("sends a new apply-app account with a Worldwide / Tech job to the wizard, carrying the job", () => {
    expect(applyAppWizardPath(fresh, "tech:senior-eng-1")).toBe("/onboarding?job=tech%3Asenior-eng-1");
    expect(applyAppWizardPath(fresh, "world:nurse-2")).toBe("/onboarding?job=world%3Anurse-2");
  });

  it("leaves every other case to /prepare's own rule", () => {
    expect(applyAppWizardPath(null, "tech:a")).toBeNull();
    expect(applyAppWizardPath({ ...fresh, signupSrc: "apply" }, "tech:a")).toBeNull();
    expect(applyAppWizardPath({ ...fresh, signupSrc: null }, "tech:a")).toBeNull();
    expect(applyAppWizardPath({ ...fresh, wizardAt: "done" }, "tech:a")).toBeNull();
    expect(applyAppWizardPath({ ...fresh, onboardingStep: 5 }, "tech:a")).toBeNull();
    expect(applyAppWizardPath(fresh, null)).toBeNull();
    expect(applyAppWizardPath(fresh, "mercor-red-teamer")).toBeNull();
    expect(applyAppWizardPath(fresh, "tech:../x")).toBeNull();
  });

  it("the wizard opened for a job ends on that job's panel; anything else keeps the default", () => {
    expect(wizardJobDonePath("tech:senior-eng-1")).toBe("/jobs?job=tech%3Asenior-eng-1");
    expect(wizardJobDonePath("world:a-1")).toBe("/jobs?job=world%3Aa-1");
    expect(wizardJobDonePath(null)).toBeNull();
    expect(wizardJobDonePath("https://evil.test")).toBeNull();
    expect(wizardJobDonePath("//evil.test")).toBeNull();
    expect(wizardJobDonePath("tech:A")).toBeNull();
  });
});
