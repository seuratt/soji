/**
 * Meta descriptions of the job pages (SEO-06). The AI job page keeps its summary but loses doubled punctuation
 * ("…on their own., Remote, $60–180/hr." → "…on their own, Remote, $60–180/hr."); the Tech and Worldwide role pages
 * get "{title} at {company} — {place} ({mode}). {summary}" instead of the raw posting text.
 */

/** Longest meta description we write; Google shows about this much. */
export const META_MAX = 155;

/** Abbreviations whose dot stays before a comma ("etc.,", "e.g.,", "Inc.,"). */
const ABBR = new Set(["etc", "eg", "ie", "inc", "ltd", "co", "corp", "vs", "approx", "dept", "no", "jr", "sr", "st"]);

/**
 * Removes a sentence end followed by a comma (".," / ". ,") and collapses spaces. Keeps abbreviation dots ("etc.,") and the
 * space some languages put before ":", ";", "!" and "?" (French "Le poste : …").
 */
export function cleanMetaText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/(^|[^\p{L}.])([\p{L}\d.]*[\p{Ll}\d)\]%])\.,/gu, (m, pre: string, word: string) =>
      ABBR.has(word.replace(/\./g, "").toLowerCase()) || /^\p{L}(\.\p{L})*$/u.test(word) ? m : `${pre}${word},`)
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

/** Heading words that may lead a posting. Alone they can also start a real sentence ("The role will focus on…"). */
const HEADING_WORDS = "about\\s+(?:the|this)\\s+(?:role|job|position|opportunity|team|company)|about\\s+us|job\\s+(?:description|summary|overview)|role\\s+(?:description|overview|summary)|position\\s+(?:description|overview|summary)|the\\s+(?:role|opportunity|position)|overview|summary|description|who\\s+we\\s+are";
/** "Heading: text" or "Heading — text": an explicit separator makes it a heading. */
const HEADING_SEP = new RegExp(`^(?:${HEADING_WORDS})\\s*[:\\-–—|]\\s*`, "i");
/** "About the Role We are…": only the "About …" / "Job description" forms, and only before a capitalised word. */
const HEADING_BARE = /^(?:about\s+(?:the|this)\s+(?:role|job|position|opportunity|team|company)|about\s+us|job\s+(?:description|summary|overview))\s+/i;
const stripBare = (s: string) => {
  const m = HEADING_BARE.exec(s);
  return m && /^\p{Lu}/u.test(s.slice(m[0].length)) ? s.slice(m[0].length) : s;
};
/** A first line that is a heading: up to 6 words, no closing punctuation, then a line break. */
const HEADING_LINE = /^[^\n.!?:;]{1,60}\n/;

/** Posting summary without leading heading lines, line breaks or the card's "…"; the start of a real sentence is never cut. */
export function cleanSummary(text: string): string {
  let s = text.trim();
  for (let i = 0; i < 3; i++) {
    const line = HEADING_LINE.exec(s);
    if (line && line[0].trim().split(/\s+/).length <= 6 && s.slice(line[0].length).trim()) s = s.slice(line[0].length).trim();
    else break;
  }
  s = s.replace(/\s+/g, " ");
  for (let i = 0; i < 3; i++) {
    const next = stripBare(s.replace(HEADING_SEP, ""));
    if (next === s) break;
    s = next;
  }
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
