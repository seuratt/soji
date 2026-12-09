/**
 * Job panel v2 (APP-517, PLANO_REDESIGN_UX_UI.md §6 Vagas): pure rules, no React, so they are testable.
 *
 * - `primaryState` decides the one primary action of the footer (prepare with AI, its locked or unavailable variants, the
 *   free plan's trial, or the listing when AI preparation is switched off).
 * - `eligLines` turns the eligibility reasons into sentences (same texts as v1's EligibilityBox).
 * - `hoursLabel` and `fitScore` format the header chip and the "Porque te serve · 94/100" line.
 */
import type { CanApply, EligibilityReason } from "./eligibility";

export type PrepStatus = "QUEUED" | "RUNNING" | "READY" | "FAILED";

/** What the panel knows about AI preparation for this role (from `jobPrepState`); `undefined` while it loads. */
export type PrepInput =
  | {
      enabled: boolean;
      /** Paid plan that is not read-only. */
      paid: boolean;
      status: PrepStatus | null;
      left: number;
    }
  | undefined;

export type PrimaryKind =
  /** The preparation state is still loading: the footer keeps the space, no button yet. */
  | "loading"
  /** Ready to prepare (eligible, quota left). */
  | "prepare"
  /** Can prepare, but the ad asks to check something first: active, with a warning caption. */
  | "check"
  /** Previous attempt failed (did not count): prepare again, with the failure caption. */
  | "retry"
  /** Being prepared: busy button, caption says we let you know. */
  | "running"
  /** CV and message ready: the next step is the listing (copy the message, apply there). */
  | "ready"
  /** The ad rules the person out: disabled with the reason visible below. */
  | "no"
  /** No preparations left this week: disabled with the reason visible below. */
  | "quota"
  /** Free plan, free week still available: opens the trial dialog. */
  | "trial"
  /** Free plan, free week already used: goes to the plan page. */
  | "pro"
  /** AI preparation is switched off for everyone: the listing is the primary. */
  | "listing"
  /** The panel's data failed to load (network): no primary; the body offers "Tentar outra vez" (QA I1). */
  | "error"
  /** The role is no longer open: "Ver outras vagas" closes the panel (QA I5). */
  | "closed";

/** Where the panel's server data stands: still loading, loaded (open role), failed, or the role is closed/unknown. */
export type PanelData = "loading" | "ok" | "error" | "closed";

export function primaryState(o: {
  /** Paid plan (Pro or trial). */
  paid: boolean;
  elig: CanApply["status"] | null;
  prep: PrepInput;
  /** Free plan only: the 7 free days were never used. */
  trialAvailable: boolean;
  /** The panel's data (detail + preparation state). Default "ok" for callers that only ask about the preparation. */
  data?: PanelData;
}): PrimaryKind {
  const data = o.data ?? "ok";
  if (data === "closed") return "closed";
  if (!o.paid) return o.trialAvailable ? "trial" : "pro";
  // A failed load never leaves a spinner: no primary until "Tentar outra vez" works.
  if (data === "error") return "error";
  if (data === "loading" || o.prep === undefined) return "loading";
  if (!o.prep.enabled) return "listing";
  // A read-only paid account (trial ended) behaves like the free plan for AI.
  if (!o.prep.paid) return o.trialAvailable ? "trial" : "pro";
  const s = o.prep.status;
  if (s === "QUEUED" || s === "RUNNING") return "running";
  if (s === "READY") return "ready";
  if (o.elig === "no") return "no";
  if (o.prep.left <= 0) return "quota";
  if (s === "FAILED") return "retry";
  return o.elig === "check" ? "check" : "prepare";
}

export type EligCopy = {
  worldwide: string;
  countryOk: string;
  countryNo: string;
  countryUnknown: string;
  residenceCheck: string;
  credentialCheck: string;
  languageOk: string;
  languageMissing: string;
  rulesExcluded: string;
  signupNo: string;
  payoutNo: string;
  notes: string;
  note: { authorization: string; signup: string; payment: string };
};
export type Names = { country: (code: string) => string; language: (code: string) => string };

const list = (codes: string[], names: Names) => codes.slice(0, 6).map(names.country).join(", ");

export function eligReasonText(r: EligibilityReason, c: EligCopy, names: Names): string {
  switch (r.kind) {
    case "worldwide":
      return c.worldwide;
    case "country_ok":
      return c.countryOk.replace("{country}", names.country(r.country));
    case "country_no":
      return c.countryNo.replace("{countries}", list(r.allowed, names));
    case "country_unknown":
      return c.countryUnknown;
    case "residence_check":
      return c.residenceCheck;
    case "credential_check":
      return c.credentialCheck;
    case "language_ok":
      return c.languageOk.replace("{language}", names.language(r.language));
    case "language_missing":
      return c.languageMissing.replace("{language}", names.language(r.language));
    case "rules_excluded":
      return c.rulesExcluded.replace("{country}", names.country(r.country));
    case "signup_no":
      return c.signupNo.replace("{countries}", list(r.allowed, names));
    case "payout_no":
      return c.payoutNo.replace("{countries}", list(r.allowed, names));
  }
}

/** The eligibility explanation as sentences: every reason, then what to confirm on the platform (not when ruled out). */
export function eligLines(elig: Pick<CanApply, "status" | "reasons" | "notes">, c: EligCopy, names: Names): string[] {
  const lines = elig.reasons.map((r) => eligReasonText(r, c, names));
  if (elig.status !== "no" && elig.notes.length > 0) lines.push(`${c.notes}: ${elig.notes.map((n) => c.note[n]).join(" · ")}.`);
  return lines;
}

/** "10-20" or "15" from the job's facts → "10–20 h/semana" (template has `{h}`). Anything else → null. */
export function hoursLabel(raw: string | null | undefined, template: string): string | null {
  if (!raw || !/^\d{1,3}(-\d{1,3})?$/.test(raw)) return null;
  return template.replace("{h}", raw.replace("-", "–"));
}

/** The matcher can add CV relevance points above 100; the panel shows a score out of 100. */
export function fitScore(score: number | null | undefined): number | null {
  if (score == null || !Number.isFinite(score)) return null;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** At most this many "Porque te serve" reasons (ticket APP-517 §3; 4 since APP-551: profession or area, kind, skills, level). */
export const WHY_MAX = 4;
