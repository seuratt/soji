/** "For you" (audit 2026-11-25 step 5): the week's 10 best fits, never one the ad rules out. Shared by the list and the e-mail. */
export const FOR_YOU_TOP = 10;

/**
 * Every open job that fits the profile and that the ad does not rule out, best first (APP-544). Its length is the
 * wizard's "N vagas abertas encaixam no teu perfil"; `pickForYou` (Vagas › Para ti) is its first 10.
 */
export function forYouCandidates<T extends { matched: boolean; score: number | null; elig: { status: string } | null }>(rows: T[]): T[] {
  return rows.filter((j) => j.matched && j.elig?.status !== "no").sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

export function pickForYou<T extends { matched: boolean; score: number | null; elig: { status: string } | null }>(rows: T[], top = FOR_YOU_TOP): T[] {
  return forYouCandidates(rows).slice(0, top);
}
