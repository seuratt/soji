/**
 * Automatic checks behind the "verified" badge of the weekly Market Match (spec §9.5, APP-205). Pure.
 * Decision (DECISIONS 2026-11-10): no live HTTP request per job here; the site already re-checks every open role daily
 * (Job.verifiedAt via /api/publish/jobs/verify), so "link answers and role still open" = active + checked in the last 7 days.
 * The badge text always says "checked automatically on <date>", never "guaranteed".
 */
export const OFFICIAL_DOMAINS = [
  "mercor.com",
  "micro1.ai",
  "outlier.ai",
  "joinhandshake.com",
  "alignerr.com",
  "dataannotation.tech",
  "prolific.com",
  "prolific.co",
  "remotasks.com",
  "appen.com",
  "toloka.ai",
  "scale.com",
  "turing.com",
  "telusinternational.com",
  "telusdigital.com",
  "hiring.sojistudio.com",
];

const PAY_TO_APPLY = /\b(application|registration|training|starter|onboarding)\s+fee\b|\bpay\s+(us\s+)?to\s+(apply|start|join)\b|\bdeposit\b|\bpurchase\s+(a\s+)?(kit|equipment)\b|\btaxa\s+de\s+(inscri|candidat)|\bcuota\s+de\s+(inscrip|registro)/i;
const DAY = 86_400_000;

export type VerifyInput = { active: boolean; verifiedAt: Date | null; referralUrl: string; text: string };
export type VerifyChecks = { open: boolean; officialDomain: boolean; noPaymentAsked: boolean; recent: boolean };
export type Verification = { checks: VerifyChecks; verified: boolean; exclude: boolean; checkedAt: string };

export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function verifyJob(j: VerifyInput, now: Date): Verification {
  const host = hostOf(j.referralUrl);
  const checks: VerifyChecks = {
    open: j.active,
    officialDomain: !!host && OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`)),
    noPaymentAsked: !PAY_TO_APPLY.test(j.text),
    recent: !!j.verifiedAt && now.getTime() - j.verifiedAt.getTime() <= 7 * DAY,
  };
  return {
    checks,
    verified: checks.open && checks.officialDomain && checks.noPaymentAsked && checks.recent,
    // A role that asks the candidate for money is never shown (§9.5); a closed one neither.
    exclude: !checks.noPaymentAsked || !checks.open,
    checkedAt: now.toISOString(),
  };
}

/** A job reported by this many different people is hidden until the owner reviews it (§9.5). */
export const REPORTS_TO_HIDE = 2;
