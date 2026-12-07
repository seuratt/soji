import { MIN_TEXT_CHARS } from "@/lib/cv/constants";
import type { JobSection } from "@/lib/job-extras/similar";
import { BLOCKED_MAX, capMore, cardFit, isBlocked, cardPrefs, countMore, explain, inferField, matchPercent, type CardJob, type Gap, type More, type PoolJob, type Reason } from "./score";

export type MatchError = "short" | "file" | "size" | "scanned" | "busy" | "unavailable";
/** `blocked`: the visitor cannot apply to this role (hard filter) or it scores 35% or less: no "apply with a tailored CV" line. */
/**
 * `cv`: the text read from an uploaded file, sent back only to the visitor who sent it (private, no-store), so the card can keep it
 * in this browser tab (sessionStorage) for other job pages. Never stored on the server.
 */
export type MatchResponse = { ok: true; percent: number; blocked: boolean; reasons: Reason[]; gaps: Gap[]; more: More; cv?: string } | { ok: false; error: MatchError };

export type MatchDeps = {
  loadJob: (section: JobSection, slug: string) => Promise<CardJob | null>;
  pool: (country: string) => Promise<PoolJob[] | null>;
};

/**
 * One check: the CV text against one role, plus how many other roles SOJI Pro would list for it. The role must load (else
 * "unavailable"); the count is optional: when the pool cannot be read in time the answer carries `more: null` and the card
 * shows the line without a number.
 */
export async function runMatch(input: { text: string; country: string; section: JobSection; slug: string }, deps: MatchDeps): Promise<MatchResponse> {
  const text = input.text.trim();
  if (text.length < MIN_TEXT_CHARS) return { ok: false, error: "short" };
  const job = await deps.loadJob(input.section, input.slug).catch(() => null);
  if (!job) return { ok: false, error: "unavailable" };

  const prefs = cardPrefs(text, input.country);
  const field = inferField(text);
  const fit = cardFit(job, text, input.country, prefs, field);
  const { reasons, gaps } = explain(fit, input.country, text);

  const pool = await deps.pool(input.country).catch(() => null);
  const more = pool ? capMore(countMore(pool, prefs, field, text, `${input.section}:${input.slug}`)) : null;
  const percent = matchPercent(fit);
  return { ok: true, percent, blocked: isBlocked(fit) || percent <= BLOCKED_MAX, reasons, gaps, more };
}
