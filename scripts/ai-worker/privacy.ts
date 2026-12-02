import { findPIIIn } from "../../src/lib/cv/pii";
import type { CvAiItem, JobPrepItem } from "./types";

/**
 * APP-556 B2 · second line of defence, with the SAME function the server uses (src/lib/cv/pii.ts): the server already
 * refuses to queue or hand out material with contacts. Before anything goes to the provider the worker checks again every
 * string of the person's material (CV, profile, guided answers, note): an e-mail (also "at"/"dot" spelled out), a phone
 * number, a link with or without http/www, a handle, an address or an ID stops the item. The job ad is not the person's
 * data and may contain the company's links; it is not checked.
 */
export function contactProblem(item: JobPrepItem | CvAiItem): string | null {
  const own = "job" in item ? [item.cv, item.note] : [item.doc.headline, item.doc.summary, item.doc.experience, item.doc.education, item.doc.skills, item.doc.languages, item.doc.certifications, item.profile, item.input];
  const kind = findPIIIn(own);
  if (kind) return `contact_${kind}`;
  if (!("job" in item) && item.doc.links && item.doc.links.length) return "contact_link";
  return null;
}
