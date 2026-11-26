import type { ApplicationStatus } from "./profile-schema";

/**
 * Application panel v2 (APP-520): pure rules, tested on their own.
 *
 * History: newest first (the first item is the current step); the first `TIMELINE_VISIBLE` are shown and the rest sit
 * behind "N passos anteriores".
 */
export const TIMELINE_VISIBLE = 4;

export function panelTimeline<E extends { id: string; to: ApplicationStatus; at: string }>(events: E[], visible: number): { shown: E[]; hidden: number } {
  const newest = [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const shown = newest.slice(0, visible);
  return { shown, hidden: newest.length - shown.length };
}
