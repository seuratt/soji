import { CV_DOC_LIMITS as L } from "@/lib/cv/cv-limits";
import { CV_TEMPLATES, isCvAccent, normalizeOrder, type CvAccent, type CvSectionKey, type CvTemplate } from "@/lib/cv/cv-options";
import type { Contact, CvDoc } from "@/lib/cv/render";

/**
 * CV Studio (Pedro 2026-12-14, JobLime-style editor): the pure part. The person edits EVERYTHING in their own CV —
 * contact block, headline, summary, roles (company, title, dates, place, points), education, skills, languages,
 * certificates and links — plus the model and the section order. Limits are the server schema's (`schema.ts` improvedCv,
 * `CV_DOC_LIMITS`), so an error shows next to the field, never as a generic refusal.
 */

/** Limits of the parts the schema caps without a shared constant (same numbers as `schema.ts`). */
export const STUDIO_LIMITS = {
  company: 120,
  title: 120,
  date: 20,
  place: 80,
  education: 8,
  school: 140,
  degree: 140,
  languages: 8,
  language: 40,
  certifications: 12,
  certification: 140,
  links: 6,
  link: 200,
  name: 80,
  email: 120,
  phone: 30,
  location: 80,
} as const;
const S = STUDIO_LIMITS;

let seq = 0;
/** A stable key for a list item, so reordering keeps React state and focus with the item. */
export const studioKey = () => `s${++seq}`;

export type SRole = { key: string; company: string; title: string; start: string; end: string; location: string; bullets: { key: string; text: string }[] };
export type SEdu = { key: string; institution: string; degree: string; year: string };
export type SLang = { key: string; language: string; level: string };
export type SText = { key: string; text: string };
export type StudioContact = { name: string; email: string; phone: string; location: string };
export type StudioState = {
  label: string;
  contact: StudioContact;
  headline: string;
  summary: string;
  roles: SRole[];
  education: SEdu[];
  skills: SText[];
  languages: SLang[];
  certifications: SText[];
  links: SText[];
  order: CvSectionKey[];
  template: CvTemplate;
  /** CV_ACCENTS key, or null for the model's own colour. */
  accent: CvAccent | null;
};
/** What `updateVersion` gets from the Studio. */
export type StudioInput = { label: string; doc: CvDoc; contact: Contact; template: CvTemplate; sectionOrder: CvSectionKey[]; accent: CvAccent | null };

const txt = (text: string): SText => ({ key: studioKey(), text });

export function studioStateFrom(v: { label: string; doc: CvDoc; template: string; sectionOrder: unknown; contact?: Contact | null; accent?: string | null }, fallback: Contact): StudioState {
  const d = v.doc;
  const c = v.contact ?? fallback;
  return {
    label: v.label,
    contact: { name: c.name ?? "", email: c.email ?? "", phone: c.phone ?? "", location: c.location ?? "" },
    headline: d.headline,
    summary: d.summary,
    roles: d.experience.map((e) => ({ key: studioKey(), company: e.company, title: e.title, start: e.start, end: e.end, location: e.location ?? "", bullets: e.bullets.map(txt) })),
    education: d.education.map((e) => ({ key: studioKey(), institution: e.institution, degree: e.degree, year: e.year ?? "" })),
    skills: d.skills.map(txt),
    languages: d.languages.map((l) => ({ key: studioKey(), language: l.language, level: l.level })),
    certifications: d.certifications.map(txt),
    links: d.links.map(txt),
    order: normalizeOrder(v.sectionOrder),
    template: (CV_TEMPLATES as readonly string[]).includes(v.template) ? (v.template as CvTemplate) : "classic",
    accent: isCvAccent(v.accent) ? v.accent : null,
  };
}

const t = (s: string) => s.trim();
/** The document the state describes: trimmed, empty items dropped (validation runs first, so nothing is silently cut). */
export function studioInput(s: StudioState): StudioInput {
  const contact: Contact = {};
  if (t(s.contact.name)) contact.name = t(s.contact.name);
  if (t(s.contact.email)) contact.email = t(s.contact.email);
  if (t(s.contact.phone)) contact.phone = t(s.contact.phone);
  if (t(s.contact.location)) contact.location = t(s.contact.location);
  return {
    label: t(s.label),
    template: s.template,
    accent: s.accent,
    sectionOrder: s.order,
    contact,
    doc: {
      headline: t(s.headline),
      summary: t(s.summary),
      experience: s.roles
        .filter((r) => t(r.company) || t(r.title) || r.bullets.some((b) => t(b.text)))
        .map((r) => ({ company: t(r.company), title: t(r.title), start: t(r.start), end: t(r.end), ...(t(r.location) ? { location: t(r.location) } : {}), bullets: r.bullets.map((b) => t(b.text)).filter(Boolean) })),
      education: s.education.filter((e) => t(e.institution) || t(e.degree)).map((e) => ({ institution: t(e.institution), degree: t(e.degree), ...(t(e.year) ? { year: t(e.year) } : {}) })),
      skills: s.skills.map((x) => t(x.text)).filter(Boolean),
      languages: s.languages.filter((l) => t(l.language)).map((l) => ({ language: t(l.language), level: t(l.level) })),
      certifications: s.certifications.map((x) => t(x.text)).filter(Boolean),
      links: s.links.map((x) => t(x.text)).filter(Boolean),
    },
  };
}

export type StudioError = { key: "required" | "tooLong" | "tooMany" | "email"; n?: number };
export type StudioErrors = Record<string, StudioError>;
/** Field ids are the inputs' ids (`cv-name`, `cv-role-0-company`, `cv-role-0-b-2`…), so saving can focus the first one. */
export function validateStudio(s: StudioState): StudioErrors {
  const e: StudioErrors = {};
  const long = (id: string, v: string, n: number) => {
    if (t(v).length > n) e[id] = { key: "tooLong", n };
  };
  const many = (id: string, count: number, n: number) => {
    if (count > n) e[id] = { key: "tooMany", n };
  };
  if (!t(s.label)) e["cv-label"] = { key: "required" };
  long("cv-label", s.label, L.label);
  long("cv-name", s.contact.name, S.name);
  long("cv-email", s.contact.email, S.email);
  if (t(s.contact.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t(s.contact.email))) e["cv-email"] = { key: "email" };
  long("cv-phone", s.contact.phone, S.phone);
  long("cv-location", s.contact.location, S.location);
  long("cv-headline", s.headline, L.headline);
  long("cv-summary", s.summary, L.summary);
  many("cv-roles", s.roles.length, L.roles);
  s.roles.forEach((r, i) => {
    long(`cv-role-${i}-company`, r.company, S.company);
    long(`cv-role-${i}-title`, r.title, S.title);
    long(`cv-role-${i}-start`, r.start, S.date);
    long(`cv-role-${i}-end`, r.end, S.date);
    long(`cv-role-${i}-location`, r.location, S.place);
    many(`cv-role-${i}-bullets`, r.bullets.filter((b) => t(b.text)).length, L.bullets);
    r.bullets.forEach((b, k) => long(`cv-role-${i}-b-${k}`, b.text, L.bulletLength));
  });
  many("cv-education", s.education.length, S.education);
  s.education.forEach((x, i) => {
    long(`cv-edu-${i}-institution`, x.institution, S.school);
    long(`cv-edu-${i}-degree`, x.degree, S.degree);
    long(`cv-edu-${i}-year`, x.year, S.date);
  });
  many("cv-skills", s.skills.filter((x) => t(x.text)).length, L.skills);
  s.skills.forEach((x, k) => long(`cv-skill-${k}`, x.text, L.skillLength));
  many("cv-languages", s.languages.length, S.languages);
  s.languages.forEach((x, i) => {
    long(`cv-lang-${i}-language`, x.language, S.language);
    long(`cv-lang-${i}-level`, x.level, S.language);
  });
  many("cv-certifications", s.certifications.filter((x) => t(x.text)).length, S.certifications);
  s.certifications.forEach((x, i) => long(`cv-cert-${i}`, x.text, S.certification));
  many("cv-links", s.links.filter((x) => t(x.text)).length, S.links);
  s.links.forEach((x, i) => long(`cv-link-${i}`, x.text, S.link));
  return e;
}

/** The Write tab's sections, in page order. */
export const STUDIO_SECTIONS = ["personal", "summary", "experience", "education", "skills", "languages", "certifications", "links"] as const;
export type StudioSection = (typeof STUDIO_SECTIONS)[number];

/** The section that holds a field id (to open it when saving finds an error there). */
export function sectionOfField(id: string): StudioSection {
  if (/^cv-(name|email|phone|location|label)$/.test(id)) return "personal";
  if (id === "cv-headline" || id === "cv-summary") return "summary";
  if (id.startsWith("cv-role")) return "experience";
  if (id.startsWith("cv-edu")) return "education";
  if (id.startsWith("cv-skill")) return "skills";
  if (id.startsWith("cv-lang")) return "languages";
  if (id.startsWith("cv-cert")) return "certifications";
  if (id.startsWith("cv-link")) return "links";
  return "personal";
}

/**
 * Where a checker finding is fixed (the "Corrigir" button of the Check tab opens that section). Rule ids of the CV Review
 * engine (`src/lib/cv/rules.ts`): contact and personal data → personal; summary, tone and words → summary; dates, order
 * and the points of each role → experience; English level → languages.
 */
export function sectionOfRule(id: string): StudioSection {
  const base = id.split(":")[0]!;
  if (["R-C01", "R-C03", "R-C04", "R-C05", "R-A05"].includes(base)) return "personal";
  if (base === "R-C06" || base === "R-E06") return "links";
  if (base === "R-E04") return "languages";
  if (base === "R-E02") return "certifications";
  if (["R-B04", "R-C07", "R-F01", "R-F03", "R-F04", "R-F05", "R-E01", "R-E03", "R-E05"].includes(base)) return "summary";
  if (base.startsWith("R-B") || base.startsWith("R-D") || base === "R-A04" || base === "R-F02" || base === "R-F06") return "experience";
  return "summary";
}

export const moveAt = <T,>(a: readonly T[], i: number, d: -1 | 1): T[] => {
  const j = i + d;
  if (j < 0 || j >= a.length) return [...a];
  const b = [...a];
  [b[i], b[j]] = [b[j]!, b[i]!];
  return b;
};

/** A blank role / education line / language for the "Adicionar" buttons. */
export const blankRole = (): SRole => ({ key: studioKey(), company: "", title: "", start: "", end: "", location: "", bullets: [txt("")] });
export const blankEdu = (): SEdu => ({ key: studioKey(), institution: "", degree: "", year: "" });
export const blankLang = (): SLang => ({ key: studioKey(), language: "", level: "" });
export const blankText = (): SText => txt("");
