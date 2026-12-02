import type { CvAiItem, JobPrepItem } from "./types";

/**
 * APP-556 · second line of defence: the server already strips name, e-mail, phone and links (docForAgent) and refuses to
 * send a CV whose words contain them. The worker checks again before anything goes to the provider: any string of the
 * person's material (CV, profile, answers, note) that looks like an e-mail, a phone number or a link stops the item.
 * The job ad is not the person's data and may contain the company's links; it is not checked.
 */
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const URL = /https?:\/\/|www\.[a-z0-9-]+\./i;
// A phone: 9+ digits with spaces, dots, dashes or brackets between them, optionally +country. Years and "3,000" do not match.
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{3,4}/;
const digits = (s: string) => (s.match(/\d/g) ?? []).length;
const looksLikePhone = (s: string) => [...s.matchAll(new RegExp(PHONE.source, "g"))].some((m) => digits(m[0]) >= 9 && /[\s.()+-]/.test(m[0]));

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

/** The reason the item must not be sent, or null when it is clean. */
export function contactProblem(item: JobPrepItem | CvAiItem): string | null {
  const own = "job" in item ? [item.cv, item.note] : [item.doc.headline, item.doc.summary, item.doc.experience, item.doc.education, item.doc.skills, item.doc.languages, item.doc.certifications, item.profile, item.input];
  for (const s of strings(own)) {
    if (EMAIL.test(s)) return "contact_email";
    if (URL.test(s)) return "contact_link";
    if (looksLikePhone(s)) return "contact_phone";
  }
  if (!("job" in item) && item.doc.links && item.doc.links.length) return "contact_link";
  return null;
}
