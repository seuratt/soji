import { fitBand, type FitBand } from "./fit-band";
/** "For you" (audit 2026-11-25 step 5): the week's 10 best fits, never one the ad rules out. Shared by the list and the e-mail. */
export const FOR_YOU_TOP = 10;

/**
 * Every open job that fits the profile and that the ad does not rule out, best first (APP-544). Its length is the
 * wizard's "N vagas abertas encaixam no teu perfil"; `pickForYou` (Vagas › Para ti) is its first 10.
 */
type Fit = { matched: boolean; score: number | null; elig: { status: string } | null; typeRank?: 0 | 1 | 2 | null; avoided?: boolean; fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null; payLow?: boolean; levelGap?: boolean; sizeFit?: boolean | null };

/**
 * APP-546 B/C: roles carrying a note go after the others (remote only for other regions, office away from the chosen
 * cities, a stated salary below the minimum, a title level far from the person's). Never hidden.
 */
const hinted = (r: Pick<Fit, "fit" | "payLow" | "levelGap">) => !!r.fit?.reasons.some((x) => !x.blocking) || !!r.payLow || !!r.levelGap;

/**
 * Order among fits (APP-546, bands in APP-551): the compatibility band first (very high ≥ 85, high 70–84, medium), then,
 * within a band, roles without notes; then the person's principal kind of work, roles outside avoided sectors, the
 * preferred company kind and the score. Rows without wizard answers (typeRank null, avoided false) keep the plain score order.
 */
const BAND_RANK: Record<FitBand, number> = { top: 0, high: 1, mid: 2 };
export function fitOrder(a: Omit<Fit, "elig" | "matched">, b: Omit<Fit, "elig" | "matched">): number {
  return (
    BAND_RANK[fitBand(a.score)] - BAND_RANK[fitBand(b.score)] ||
    Number(hinted(a)) - Number(hinted(b)) ||
    (a.typeRank ?? 0) - (b.typeRank ?? 0) ||
    Number(!!a.avoided) - Number(!!b.avoided) ||
    // APP-546 C: the preferred company kind first (no preference = no effect).
    Number(a.sizeFit === false) - Number(b.sizeFit === false) ||
    (b.score ?? 0) - (a.score ?? 0)
  );
}

/** Fits the ad does not rule out and the wizard answers do not rule out (APP-546 B: workplace, country, visa). */
export function forYouCandidates<T extends Fit>(rows: T[]): T[] {
  return rows.filter((j) => j.matched && j.elig?.status !== "no" && j.fit?.eligible !== false).sort(fitOrder);
}

export function pickForYou<T extends Fit>(rows: T[], top = FOR_YOU_TOP): T[] {
  return forYouCandidates(rows).slice(0, top);
}
