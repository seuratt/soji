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
  /** Optional link at the end of the story card (e.g. the role the story is about); `path` is a site path without the
   * locale, such as "jobs/<slug>". Tagged utm_content=story so clicks the story brings can be counted. */
  link?: { path: string; label: string };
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
export const STORIES: Story[] = [
  {
    "edition": "2026-12-01",
    "format": "myth or fact",
    "type": "data",
    "en": {
      "subject": "Open outside the US? We counted",
      "preheader": "On 25 November, 17 new roles listed no country limit. One of them still expects US coding rules.",
      "kicker": "Myth or fact",
      "title": "17 new roles with no country limit, and one catch",
      "body": "Are these AI training jobs only for people in the US? On 25 November we counted the roles added to SOJI in the past seven days. Seventeen listed no country limit. Sixteen were US only, and ten were open to a few other countries, such as Brazil, Mexico or Japan. One catch: Micro1's inpatient coder role is open worldwide but asks for an active CCS credential and US coding systems like MS-DRG. The label says where you can apply from. The requirements say whether you fit.",
      "note": "",
      "cvLead": "If a role names a credential or a system, your CV should name it too, in the same words. Check how yours reads.",
      "nextRead": {
        "slug": "remote-jobs-that-hire-worldwide-which-fields-are-open-to-every-country",
        "label": "Remote jobs that hire worldwide: which fields are open to every country"
      }
    },
    "pt": {
      "subject": "Só para quem vive nos EUA? Contámos",
      "preheader": "A 25 de novembro, 17 vagas novas não tinham limite de país. Uma delas pede regras de codificação dos EUA.",
      "kicker": "Mito ou facto",
      "title": "17 vagas novas sem limite de país, e um senão",
      "body": "As vagas de treino de IA são só para quem vive nos EUA? A 25 de novembro contámos as vagas que entraram no SOJI na última semana. Dezassete não tinham limite de país. Dezasseis eram só para os EUA e dez abriam a poucos países, como o Brasil, México ou Japão. Um senão: a vaga de codificador hospitalar da Micro1 aceita todo o mundo, mas pede a credencial CCS e sistemas dos EUA, como o MS-DRG. O rótulo diz de onde te podes candidatar. Os requisitos dizem se encaixas.",
      "note": "",
      "cvLead": "Se uma vaga nomeia uma credencial ou um sistema, o teu currículo deve nomeá-lo também, com as mesmas palavras. Vê como o teu se lê.",
      "nextRead": {
        "slug": "remote-jobs-that-hire-worldwide-which-fields-are-open-to-every-country",
        "label": "Trabalhos remotos para todo o mundo: que áreas estão abertas a qualquer país"
      }
    },
    "es": {
      "subject": "¿Solo para quien vive en EE. UU.? Contamos",
      "preheader": "El 25 de noviembre, 17 puestos nuevos no tenían límite de país. Uno pide normas de codificación de EE. UU.",
      "kicker": "Mito o realidad",
      "title": "17 puestos nuevos sin límite de país, y una pega",
      "body": "¿Estos trabajos de entrenamiento de IA son solo para quien vive en EE. UU.? El 25 de noviembre contamos los puestos que entraron en SOJI la semana anterior. Diecisiete no tenían límite de país. Dieciséis eran solo para EE. UU., y diez se abrían a pocos países, como Brasil, México o Japón. Una pega: el puesto de codificador hospitalario de Micro1 acepta todo el mundo, pero pide la credencial CCS activa y sistemas de EE. UU., como MS-DRG. La etiqueta dice desde dónde puedes postular. Los requisitos dicen si encajas.",
      "note": "",
      "cvLead": "Si un puesto nombra una credencial o un sistema, tu CV también debería nombrarlo, con las mismas palabras. Mira cómo se lee el tuyo.",
      "nextRead": {
        "slug": "remote-jobs-that-hire-worldwide-which-fields-are-open-to-every-country",
        "label": "Trabajos remotos para todo el mundo: qué campos están abiertos a cualquier país"
      }
    }
  },
];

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
    if (s.link && (!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(s.link.path) || !s.link.label.trim())) out.push(`${at}: link needs a site path (e.g. jobs/<slug>) and a label`);
  }
  return out;
}
