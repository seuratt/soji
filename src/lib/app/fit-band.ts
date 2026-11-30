/**
 * APP-551 · Compatibility bands, shared by the list order (for-you-pick), the % on the row and the panel (client-safe, no
 * dependencies): very high ≥ 85, high 70–84, medium below 70.
 */
export type FitBand = "top" | "high" | "mid";
export const FIT_TOP = 85;
export const FIT_HIGH = 70;
export const fitBand = (score: number | null | undefined): FitBand => (score != null && score >= FIT_TOP ? "top" : score != null && score >= FIT_HIGH ? "high" : "mid");

/**
 * QA I1 · The one rule for "is a fit, with its %", shared by the row and the panel: a paid plan, a fit (not ruled out by
 * the ad nor by the wizard answers, not two levels away, not an unwanted kind, no missing language) with a score.
 * Returns the % (0–100) or null.
 */
export function fitPercent(job: { matched: boolean; score: number | null; elig?: { status: string } | null; fit?: { eligible: boolean } | null }, paid: boolean): number | null {
  if (!paid || !job.matched || job.score == null || !Number.isFinite(job.score)) return null;
  if (job.elig?.status === "no" || job.fit?.eligible === false) return null;
  return Math.max(0, Math.min(100, Math.round(job.score)));
}
