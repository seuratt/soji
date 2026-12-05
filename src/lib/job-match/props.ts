import type { JobSection } from "@/lib/job-extras/similar";
import { matchCopy, type MatchCopy } from "./copy";

/** What the client card needs. Only the copy and the role's address: the role's data stays on the server. */
export type MatchCardProps = { section: JobSection; slug: string; locale: string; jobRef: string; copy: MatchCopy };
/** The popup only carries its own two lines and the Pro sentence (every Apply button on a page gets a copy of these props). */
export type MatchPopupProps = { copy: Pick<MatchCopy, "popup" | "more"> };

/** Switch off: no card and no popup line (null renders nothing). */
export function matchCardProps(on: boolean, i: { section: JobSection; slug: string; locale: string; jobRef: string }): MatchCardProps | null {
  return on ? { ...i, copy: matchCopy(i.locale) } : null;
}

export function matchPopupProps(on: boolean, locale: string): MatchPopupProps | null {
  if (!on) return null;
  const c = matchCopy(locale);
  return { copy: { popup: c.popup, more: c.more } };
}
