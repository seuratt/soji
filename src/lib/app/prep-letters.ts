import type { AppSettings } from "./settings";

/**
 * Part 2 of SPEC_WIZARD_CV_PRIMEIRO_2026-12-16 (Pedro's poll, decisions 21–25): per job, the AI writes only the cover
 * letter and the message; the AI-tailored CV per job is gone (CVs already made stay readable). Instead, a rule-based
 * checklist shows what the job asks for that the CV does not show, with a button to CV Studio.
 * Costs: letter + message together 1 credit, either alone 1, again 1; improving the CV in general 2. Plan credits stay.
 * Switch `prep_letters` (off · preview e-mails · on). The /pro and FAQ texts change with the same switch (Pedro 16/12).
 */
export function prepLettersOn(
  settings: Pick<AppSettings, "prepLetters" | "prepLettersPreview">,
  account: { email?: string | null } | null,
  opts: { env?: string } = {},
): boolean {
  const env = opts.env ?? process.env.NODE_ENV;
  if (env === "development" && process.env.SOJI_DEV_PREP_LETTERS === "on") return true;
  if (settings.prepLetters === "on") return true;
  if (settings.prepLetters === "preview") {
    const email = account?.email?.trim().toLowerCase();
    return !!email && settings.prepLettersPreview.includes(email);
  }
  return false;
}

/** The kinds a person can ask for on a job: with the switch on, no tailored CV (FULL); "PAIR" = letter + message. */
export type PrepChoice = "PAIR" | "LETTER" | "MESSAGE" | "FULL";
export const prepChoices = (on: boolean): PrepChoice[] => (on ? ["PAIR", "LETTER", "MESSAGE"] : ["FULL", "MESSAGE", "LETTER"]);
