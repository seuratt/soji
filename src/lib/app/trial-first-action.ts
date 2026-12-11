/**
 * Free week that starts by itself on the first Pro-gated action (funnel audit 2026-12-11, F0.1). Pure mapping from the
 * `startTrial` outcome to what the client does next; the action itself lives in app-billing.ts (one source of truth for
 * eligibility, seat cap and waitlist).
 */
export const TRIAL_MS = 7 * 86_400_000;

export type StartTrialError = "signed_out" | "used" | "full" | "not_free" | "verify_email" | "pilot_intake_paused";

export type FirstActionTrial =
  /** The free week started now: continue the action, show the confirmation with the end date. */
  | { status: "started"; endsAt: string }
  /** Already on the free week (double click, second tab): continue silently. */
  | { status: "running" }
  /** Seat cap or sign-up closed: the account is on the waiting list; keep today's upsell. */
  | { status: "full" }
  /** Free week already used: normal upgrade path. */
  | { status: "used" }
  /** Not verified, paused, signed out, already Pro/granted: keep today's dialog / upsell, unchanged. */
  | { status: "unavailable"; error: Exclude<StartTrialError, "used" | "full"> };

export function mapFirstActionTrial(
  r: { ok: true; endsAt: Date } | { ok: false; error: StartTrialError },
  /** Plan right after a refused start, to tell "used" apart from "a parallel call just started it". */
  current: { plan: string } | null,
): FirstActionTrial {
  if (r.ok) return { status: "started", endsAt: r.endsAt.toISOString() };
  if (r.error === "used" && current?.plan === "TRIAL") return { status: "running" };
  if (r.error === "used") return { status: "used" };
  if (r.error === "full") return { status: "full" };
  return { status: "unavailable", error: r.error };
}
