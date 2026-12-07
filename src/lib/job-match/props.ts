import type { JobSection } from "@/lib/job-extras/similar";
import { matchCopy, type MatchCopy } from "./copy";

/**
 * The page's own Apply address, for the card's "Apply to this job" link: a SOJI job's internal form (counted as apply_click) or
 * the /go/* redirect of a Tech/Worldwide role (counted there). Same address and counting as the page's Apply button.
 */
export type MatchApply = { kind: "internal"; href: string; params: Record<string, string> } | { kind: "external"; href: string };
/** What the client card needs. Only the copy and the role's address: the role's data stays on the server. */
export type MatchCardProps = { section: JobSection; slug: string; locale: string; jobRef: string; copy: MatchCopy; apply?: MatchApply | null };
/** The popup only carries its own two lines and the Pro sentence (every Apply button on a page gets a copy of these props). */
export type MatchPopupProps = { copy: Pick<MatchCopy, "popup" | "more" | "verdict"> };

/** Switch off: no card and no popup line (null renders nothing). */
export function matchCardProps(on: boolean, i: { section: JobSection; slug: string; locale: string; jobRef: string; apply?: MatchApply | null }): MatchCardProps | null {
  return on ? { ...i, copy: matchCopy(i.locale) } : null;
}

export function matchPopupProps(on: boolean, locale: string): MatchPopupProps | null {
  if (!on) return null;
  const c = matchCopy(locale);
  return { copy: { popup: c.popup, more: c.more, verdict: c.verdict } };
}
