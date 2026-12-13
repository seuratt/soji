import { fitBand, type FitBand } from "./fit-band";
/** "For you" (audit 2026-11-25 step 5): the week's 10 best fits, never one the ad rules out. Shared by the list and the e-mail. */
export const FOR_YOU_TOP = 10;

/**
 * Every open job that fits the profile and that the ad does not rule out, best first (APP-544). Its length is the
 * wizard's "N vagas abertas encaixam no teu perfil"; `pickForYou` (Vagas › Para ti) is its first 10.
 */
type Fit = { matched: boolean; score: number | null; elig: { status: string } | null; typeRank?: 0 | 1 | 2 | null; avoided?: boolean; fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null; payLow?: boolean; levelGap?: boolean; sizeFit?: boolean | null; createdAt?: string; /** Onda A · free rows: the paid order, computed on the server (no score sent). */ teaserRank?: number };

/**
 * APP-546 B/C: roles carrying a note go after the others (remote only for other regions, office away from the chosen
 * cities, a stated salary below the minimum, a title level far from the person's, a sector the person avoids). Never hidden.
 */
const hinted = (r: Pick<Fit, "fit" | "payLow" | "levelGap" | "avoided">) => !!r.fit?.reasons.some((x) => !x.blocking) || !!r.payLow || !!r.levelGap || !!r.avoided;

/**
 * Order among fits (APP-551, Lead decision after QA I2): the compatibility band (very high ≥ 85, high 70–84, medium), then
 * roles without notes, then the % (the principal kind of work is already in it, +5), then the newest. "Ordenadas por
 * compatibilidade" means exactly that: within a band and without notes, a higher % is always first.
 */
const BAND_RANK: Record<FitBand, number> = { top: 0, high: 1, mid: 2 };
export function fitOrder(a: Omit<Fit, "elig" | "matched">, b: Omit<Fit, "elig" | "matched">): number {
  if (a.teaserRank != null && b.teaserRank != null) return a.teaserRank - b.teaserRank;
  return (
    BAND_RANK[fitBand(a.score)] - BAND_RANK[fitBand(b.score)] ||
    Number(hinted(a)) - Number(hinted(b)) ||
    (b.score ?? 0) - (a.score ?? 0) ||
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")
  );
}

/** Fits the ad does not rule out and the wizard answers do not rule out (APP-546 B: workplace, country, visa). */
export function forYouCandidates<T extends Fit>(rows: T[]): T[] {
  return rows.filter((j) => j.matched && j.elig?.status !== "no" && j.fit?.eligible !== false).sort(fitOrder);
}

export function pickForYou<T extends Fit>(rows: T[], top = FOR_YOU_TOP): T[] {
  return forYouCandidates(rows).slice(0, top);
}
