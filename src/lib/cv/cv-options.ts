/**
 * Small, dependency-free lists shared by the server (PDF/Word builders) and client components (model picker, language menu).
 * Kept apart from pdf.ts and render.ts so the browser bundle never pulls in pdf-lib or the rule engine.
 */

/** Every model the builder can draw. The SOJI App offers all of them (CvVersion.template); the public CV Review keeps its own three. */
export const CV_TEMPLATES = ["classic", "compact", "modern", "executive", "minimal"] as const;
export type CvTemplate = (typeof CV_TEMPLATES)[number];
export const isCvTemplate = (v: unknown): v is CvTemplate => typeof v === "string" && (CV_TEMPLATES as readonly string[]).includes(v);

/** Languages a CV document can be written in (spec CV IA §8.2). Latin script only: the PDF uses Helvetica (§8.3). */
export const CV_DOC_LOCALES = ["en", "pt", "es", "fr", "de", "it"] as const;
export type CvDocLocale = (typeof CV_DOC_LOCALES)[number];
export const isCvDocLocale = (v: unknown): v is CvDocLocale => typeof v === "string" && (CV_DOC_LOCALES as readonly string[]).includes(v);

/** Words a CV prints in its own language: an open role's end date and a native language level. */
export const CV_DOC_WORDS: Record<CvDocLocale, { present: string; native: string }> = {
  en: { present: "Present", native: "Native" },
  pt: { present: "Atual", native: "Nativo" },
  es: { present: "Actualidad", native: "Nativo" },
  fr: { present: "Présent", native: "Langue maternelle" },
  de: { present: "Heute", native: "Muttersprache" },
  it: { present: "Presente", native: "Madrelingua" },
};

/** CV sections a version can reorder (the header — name, contact, headline — always stays on top). */
export const CV_SECTION_KEYS = ["summary", "experience", "education", "skills", "languages", "certifications", "links"] as const;
export type CvSectionKey = (typeof CV_SECTION_KEYS)[number];
/** Any saved order → a full, valid order: unknown and repeated keys dropped, missing ones appended in the default order. */
export function normalizeOrder(order: unknown): CvSectionKey[] {
  const given = Array.isArray(order) ? order.filter((k): k is CvSectionKey => (CV_SECTION_KEYS as readonly string[]).includes(k as string)) : [];
  const seen = [...new Set(given)];
  return [...seen, ...CV_SECTION_KEYS.filter((k) => !seen.includes(k))];
}

/** Section titles printed in a CV (PDF, text, Word). Keys match the PDF section ids; every label is recognised by rules.ts isHeader. */
export type CvSectionLabels = { summary: string; experience: string; education: string; skills: string; languages: string; certifications: string; links: string };
export const CV_SECTION_LABELS: Record<CvDocLocale, CvSectionLabels> = {
  en: { summary: "Summary", experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", certifications: "Certifications", links: "Links" },
  pt: { summary: "Resumo", experience: "Experiência", education: "Educação", skills: "Competências", languages: "Línguas", certifications: "Certificados", links: "Links" },
  es: { summary: "Resumen", experience: "Experiencia", education: "Formación", skills: "Competencias", languages: "Idiomas", certifications: "Certificados", links: "Enlaces" },
  fr: { summary: "Profil", experience: "Expérience professionnelle", education: "Formation", skills: "Compétences", languages: "Langues", certifications: "Certifications", links: "Liens" },
  de: { summary: "Zusammenfassung", experience: "Berufserfahrung", education: "Ausbildung", skills: "Kenntnisse", languages: "Sprachen", certifications: "Zertifikate", links: "Links" },
  it: { summary: "Profilo", experience: "Esperienza", education: "Istruzione", skills: "Competenze", languages: "Lingue", certifications: "Certificazioni", links: "Link" },
};
