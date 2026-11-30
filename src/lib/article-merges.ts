/**
 * Merging duplicate "is X legit" articles (traffic plan P4 #11). Each platform has two articles with the same search
 * intent ("…what-to-check-before-you-apply" and "…pay-and-alternatives"), in 7 languages. The plan tests the merge on
 * two platforms first and measures 28 days before doing the others.
 *
 * A merge is a 301 from `from` to `to` in every language, and `from` leaves the sitemaps. Only `active` entries apply.
 * Before switching one on: pick the weaker article with Search Console (clicks and impressions, 90 days, all
 * languages), move anything unique from it into `to`, write the start date in `since`, and get Pedro's "yes" (it changes
 * production URLs). Test plan: Estrategia Social/PLANO_FUSAO_LEGIT_2026-11-26.md.
 */
export type ArticleMerge = { from: string; to: string; active: boolean; since?: string };

export const ARTICLE_MERGES: ArticleMerge[] = [
  // Test started 2026-11-26 (Pedro approved these two, in this direction). Measure 28 days before merging other platforms.
  { from: "is-alignerr-legit-pay-and-alternatives", to: "is-alignerr-legit-what-to-check-before-you-apply", active: true, since: "2026-11-26" },
  { from: "is-handshake-ai-legit-pay-and-alternatives", to: "is-handshake-ai-legit-what-to-check-before-you-apply", active: true, since: "2026-11-26" },
];

/** The article a slug is merged into, or null. */
export function mergedInto(slug: string, merges: ArticleMerge[] = ARTICLE_MERGES): string | null {
  return merges.find((m) => m.active && m.from === slug)?.to ?? null;
}
