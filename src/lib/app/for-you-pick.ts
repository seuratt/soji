/** "For you" (audit 2026-11-25 step 5): the week's 10 best fits, never one the ad rules out. Shared by the list and the e-mail. */
export const FOR_YOU_TOP = 10;

/**
 * Every open job that fits the profile and that the ad does not rule out, best first (APP-544). Its length is the
 * wizard's "N vagas abertas encaixam no teu perfil"; `pickForYou` (Vagas › Para ti) is its first 10.
 */
type Fit = { matched: boolean; score: number | null; elig: { status: string } | null; typeRank?: 0 | 1 | 2 | null; avoided?: boolean; fit?: { eligible: boolean; reasons: { blocking: boolean }[] } | null };

/** APP-546 B: roles carrying a non-blocking note (remote only for other regions, office away from the chosen cities…). */
const hinted = (r: Pick<Fit, "fit">) => !!r.fit?.reasons.some((x) => !x.blocking);

/**
 * Order among fits (APP-546): the person's principal kind of work first, then roles outside avoided sectors, then the
 * score. Rows without wizard answers (typeRank null, avoided false) keep the plain score order.
 */
export function fitOrder(a: Omit<Fit, "elig" | "matched">, b: Omit<Fit, "elig" | "matched">): number {
  return (a.typeRank ?? 0) - (b.typeRank ?? 0) || Number(hinted(a)) - Number(hinted(b)) || Number(!!a.avoided) - Number(!!b.avoided) || (b.score ?? 0) - (a.score ?? 0);
}

/** Fits the ad does not rule out and the wizard answers do not rule out (APP-546 B: workplace, country, visa). */
export function forYouCandidates<T extends Fit>(rows: T[]): T[] {
  return rows.filter((j) => j.matched && j.elig?.status !== "no" && j.fit?.eligible !== false).sort(fitOrder);
}

export function pickForYou<T extends Fit>(rows: T[], top = FOR_YOU_TOP): T[] {
  return forYouCandidates(rows).slice(0, top);
}
