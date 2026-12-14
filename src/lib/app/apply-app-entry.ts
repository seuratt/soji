import { parseJobRef } from "./job-ref";
import { setupDone } from "./profile-wizard";

/**
 * Sign-ups from the "apply through the SOJI App" modal on Worldwide / Tech role pages (switch apply_via_app, plan phase 2;
 * Pedro's poll 14/12: account with the job saved → setup wizard → that job's panel). Pure rules for /prepare and /onboarding.
 * Other job-entry sign-ups keep their flow (the job panel's two-question setup, funnel wave 0).
 */
export const APPLY_APP_SIGNUP_SRC = "apply-app";

type EntryAccount = { signupSrc?: string | null; wizardAt?: string | null; wizardStep?: number | null; onboardingStep: number };

/** The wizard path (relative to the App) an apply-app sign-up goes to before the job, or null when /prepare keeps its own rule. */
export function applyAppWizardPath(account: EntryAccount | null, jobRef: string | null): string | null {
  if (!account || account.signupSrc !== APPLY_APP_SIGNUP_SRC || setupDone(account)) return null;
  const ref = parseJobRef(jobRef);
  if (!ref || ref.source === "soji") return null;
  return `/onboarding?job=${encodeURIComponent(ref.ref)}`;
}

/** Where the wizard ends (relative to the App) when it was opened for a job: that job's panel. Null for anything else. */
export function wizardJobDonePath(raw: string | null | undefined): string | null {
  const ref = parseJobRef(raw ?? null);
  return ref ? `/jobs?job=${encodeURIComponent(ref.ref)}` : null;
}
