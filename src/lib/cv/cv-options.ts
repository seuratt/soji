/**
 * Small, dependency-free lists shared by the server (PDF/Word builders) and client components (model picker, language menu).
 * Kept apart from pdf.ts and render.ts so the browser bundle never pulls in pdf-lib or the rule engine.
 */

/** Every model the builder can draw. The SOJI App offers all of them (CvVersion.template); the public CV Review keeps its own three. */
export const CV_TEMPLATES = ["classic", "compact", "modern", "executive", "minimal", "elegant", "bold", "banner", "sidebar", "split"] as const;
export type CvTemplate = (typeof CV_TEMPLATES)[number];
export const isCvTemplate = (v: unknown): v is CvTemplate => typeof v === "string" && (CV_TEMPLATES as readonly string[]).includes(v);

/**
 * CV Studio models (Pedro 2026-12-14): how each one lays out the page. "single" and "banner" are one column (every
 * application system reads them in order); "sidebar" (dark column on the left) and "split" (light column on the right)
 * put contacts, skills, languages, certificates and links beside the main text — more visual, but some systems read
 * two columns out of order, so the picker says so (`ats: false`).
 */
export type CvLayout = "single" | "banner" | "sidebar" | "split";
export const CV_TEMPLATE_META: Record<CvTemplate, { layout: CvLayout; ats: boolean }> = {
  classic: { layout: "single", ats: true },
  compact: { layout: "single", ats: true },
  modern: { layout: "single", ats: true },
  executive: { layout: "single", ats: true },
  minimal: { layout: "single", ats: true },
  elegant: { layout: "single", ats: true },
  bold: { layout: "single", ats: true },
  banner: { layout: "banner", ats: true },
  sidebar: { layout: "sidebar", ats: false },
  split: { layout: "split", ats: false },
};
/** Sections a two-column model puts in its side column (the rest stays in the main one, in the person's order). */
export const SIDE_SECTIONS = ["skills", "languages", "certifications", "links"] as const;

/**
 * Accent colours a person can pick for any model (null = the model's own). All dark enough for white text on them
 * (banner, sidebar) and for coloured text on white: contrast ≥ 4.5:1 both ways.
 */
export const CV_ACCENTS = {
  indigo: "#3730a3",
  blue: "#1d4ed8",
  teal: "#0f766e",
  green: "#166534",
  bordeaux: "#9f1239",
  plum: "#6b21a8",
  ochre: "#92400e",
  graphite: "#1f2937",
} as const;
export type CvAccent = keyof typeof CV_ACCENTS;
export const isCvAccent = (v: unknown): v is CvAccent => typeof v === "string" && v in CV_ACCENTS;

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
export type CvSectionLabels = { summary: string; experience: string; education: string; skills: string; languages: string; certifications: string; links: string; /** Side column title of the two-column models. */ contact?: string };
export const CV_SECTION_LABELS: Record<CvDocLocale, CvSectionLabels> = {
  en: { summary: "Summary", experience: "Experience", education: "Education", skills: "Skills", languages: "Languages", certifications: "Certifications", links: "Links", contact: "Contact" },
  pt: { summary: "Resumo", experience: "Experiência", education: "Educação", skills: "Competências", languages: "Línguas", certifications: "Certificados", links: "Links", contact: "Contacto" },
  es: { summary: "Resumen", experience: "Experiencia", education: "Formación", skills: "Competencias", languages: "Idiomas", certifications: "Certificados", links: "Enlaces", contact: "Contacto" },
  fr: { summary: "Profil", experience: "Expérience professionnelle", education: "Formation", skills: "Compétences", languages: "Langues", certifications: "Certifications", links: "Liens", contact: "Contact" },
  de: { summary: "Zusammenfassung", experience: "Berufserfahrung", education: "Ausbildung", skills: "Kenntnisse", languages: "Sprachen", certifications: "Zertifikate", links: "Links", contact: "Kontakt" },
  it: { summary: "Profilo", experience: "Esperienza", education: "Istruzione", skills: "Competenze", languages: "Lingue", certifications: "Certificazioni", links: "Link", contact: "Contatti" },
};
