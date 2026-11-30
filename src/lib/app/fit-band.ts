/**
 * APP-551 · Compatibility bands, shared by the list order (for-you-pick), the % on the row and the panel (client-safe, no
 * dependencies): very high ≥ 85, high 70–84, medium below 70.
 */
export type FitBand = "top" | "high" | "mid";
export const FIT_TOP = 85;
export const FIT_HIGH = 70;
export const fitBand = (score: number | null | undefined): FitBand => (score != null && score >= FIT_TOP ? "top" : score != null && score >= FIT_HIGH ? "high" : "mid");
