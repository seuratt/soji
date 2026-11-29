/**
 * Meta descriptions of the job pages (SEO-06). The AI job page keeps its summary but loses doubled punctuation
 * ("…on their own., Remote, $60–180/hr." → "…on their own, Remote, $60–180/hr."); the Tech and Worldwide role pages
 * get "{title} at {company} — {place} ({mode}). {summary}" instead of the raw posting text.
 */

/** Longest meta description we write; Google shows about this much. */
export const META_MAX = 155;

/** Removes a sentence end that is followed by a comma (".," / ". ,") and collapses spaces. */
export function cleanMetaText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([a-z0-9)\]%])[.],/g, "$1,")
    .trim();
}

/** Joins description parts with ", ", dropping the full stop that ended the previous part. Empty parts are skipped. */
export function joinMeta(parts: (string | null | undefined)[]): string {
  const kept = parts.map((p) => (p ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
  return cleanMetaText(kept.map((p, i) => (i < kept.length - 1 ? p.replace(/[.]+$/, "") : p)).join(", "));
}

/** Cuts at `max` characters on a word boundary, with "…" when something was cut. */
export function clipWords(text: string, max = META_MAX): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.—–-]+$/, "")}…`;
}

/** Section headings that postings put before the first paragraph ("About the Role", "Job Description: …"). */
const HEADING = /^(?:about\s+(?:the|this)\s+(?:role|job|position|opportunity|team|company)|about\s+us|about\s+the\s+company|job\s+(?:description|summary|overview)|role\s+(?:description|overview|summary)|position\s+(?:description|overview|summary)|the\s+(?:role|opportunity|position)|overview|summary|description|who\s+we\s+are)\s*[:\-–—|]*\s+/i;

/** Posting summary without leading headings, line breaks or the card's "…". */
export function cleanSummary(text: string): string {
  let s = text.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3 && HEADING.test(s); i++) s = s.replace(HEADING, "");
  return s.replace(/…$/, "").trim();
}

const AT: Record<string, string> = { pt: "em", es: "en" };

/** "{title} at {company} — {place} ({mode}). {summary}", at most META_MAX characters, never cutting a word. */
export function roleMetaDescription(j: { title: string; company: string; place: string; mode: string; summary: string }, locale: string): string {
  const where = j.place && j.place.toLowerCase() !== j.mode.toLowerCase() ? `${j.place} (${j.mode})` : j.mode;
  const head = `${j.title.trim()} ${AT[locale] ?? "at"} ${j.company.trim()} — ${where}.`;
  const summary = cleanSummary(j.summary);
  return clipWords(cleanMetaText(summary ? `${head} ${summary}` : head));
}
