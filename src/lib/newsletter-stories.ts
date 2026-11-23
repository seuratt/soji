/**
 * The story that opens a weekly digest. One entry per edition, prepared by the weekly newsletter routine (story.json),
 * reviewed and approved by the owner, then added to STORIES. An edition without an entry goes out without a story.
 */
export type StoryLocale = {
  /** Email subject, at most 45 characters. */
  subject: string;
  /** Preview text, at most 110 characters. */
  preheader: string;
  kicker: string;
  /** At most 75 characters. */
  title: string;
  /** 60 to 90 words, plain text. */
  body: string;
  /** Required for illustrative stories. */
  note?: string;
  /** The line above the CV Review button. */
  cvLead: string;
  /** Blog article to read next; `slug` is the post's slug on the site. */
  nextRead?: { slug: string; label: string };
};

export type Story = {
  /** "YYYY-MM-DD": the Tuesday the edition is sent (UTC), same as `editionKey`. */
  edition: string;
  format: string;
  type: "data" | "job" | "illustrative";
  en: StoryLocale;
  pt?: StoryLocale;
  es?: StoryLocale;
};

/** Add approved stories here, newest last. */
export const STORIES: Story[] = [];

const STORY_LOCALES = ["en", "pt", "es"] as const;

/** The story of an edition in a language, or null: no story for that week, or none in that language (no automatic translation). */
export function storyFor(edition: string, locale: string, stories: Story[] = STORIES): StoryLocale | null {
  const story = stories.find((s) => s.edition === edition);
  if (!story || !(STORY_LOCALES as readonly string[]).includes(locale)) return null;
  return story[locale as (typeof STORY_LOCALES)[number]] ?? null;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Problems that would stop a story from going out; empty when it is fine. */
export function storyProblems(story: Story): string[] {
  const out: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(story.edition)) out.push(`${story.edition}: edition must be YYYY-MM-DD`);
  for (const l of STORY_LOCALES) {
    const s = story[l];
    if (!s) {
      if (l === "en") out.push(`${story.edition}: English version is required`);
      continue;
    }
    const at = `${story.edition}/${l}`;
    if (!s.subject || s.subject.length > 45) out.push(`${at}: subject must be 1-45 characters`);
    if (!s.preheader || s.preheader.length > 110) out.push(`${at}: preheader must be 1-110 characters`);
    if (!s.kicker) out.push(`${at}: kicker is empty`);
    if (!s.title || s.title.length > 75) out.push(`${at}: title must be 1-75 characters`);
    const n = words(s.body);
    if (n < 60 || n > 90) out.push(`${at}: body must be 60-90 words (is ${n})`);
    if (/<[a-z/][^>]*>/i.test(s.body)) out.push(`${at}: body must be plain text`);
    if (story.type === "illustrative" && !s.note?.trim()) out.push(`${at}: illustrative stories need a note`);
    if (!s.cvLead) out.push(`${at}: cvLead is empty`);
    if (s.nextRead && !/^[a-z0-9-]+$/.test(s.nextRead.slug)) out.push(`${at}: nextRead.slug is not a slug`);
  }
  return out;
}
