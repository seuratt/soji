import { redactPIIIn, redactPII } from "../../src/lib/cv/pii";
import type { CvAiItem, JobPrepItem } from "./types";

/**
 * APP-556 B2 (round 2) · second line of defence with the SAME function the server uses (src/lib/cv/pii.ts). Lead decision:
 * redact, never reject. Before anything goes to the provider, contact data is removed again from the person's material
 * (CV, note, profile, guided answers); a normal CV is never stopped. The job ad is not the person's data (it may carry the
 * company's own links) and is left as is.
 */
export function redactItem<T extends JobPrepItem | CvAiItem>(item: T): T {
  if ("job" in item) {
    const j = item as JobPrepItem;
    return { ...j, cv: redactPIIIn(j.cv), note: j.note ? redactPII(j.note) || null : null } as unknown as T;
  }
  const c = item as CvAiItem;
  return { ...c, doc: { ...redactPIIIn(c.doc), links: [] }, profile: redactPIIIn(c.profile), ...(c.input ? { input: redactPIIIn(c.input) } : {}) } as unknown as T;
}
