/** "For you" (audit 2026-11-25 step 5): the week's 10 best fits, never one the ad rules out. Shared by the list and the e-mail. */
export const FOR_YOU_TOP = 10;
export function pickForYou<T extends { matched: boolean; score: number | null; elig: { status: string } | null }>(rows: T[], top = FOR_YOU_TOP): T[] {
  return rows
    .filter((j) => j.matched && j.elig?.status !== "no")
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, top);
}
