import type { CvDoc, Contact } from "./render";
import type { CvStructure } from "./structure";
import type { PdfSection } from "./pdf";

const LANG_RE = /^(.+?)\s*[(:\-–—]\s*(.+?)\)?$/;

/** The working CV as the document the PDF and the checker use. Links come from the contact block; nothing is added. */
export function structureToDoc(s: CvStructure): { doc: CvDoc; contact: Contact } {
  const doc: CvDoc = {
    headline: s.headline,
    summary: s.summary,
    experience: s.experience.filter((r) => r.title || r.company).map((r) => ({ company: r.company, title: r.title, start: r.start, end: r.end, bullets: r.bullets })),
    education: s.education.map((e) => ({ institution: e.institution, degree: e.degree, ...(e.year ? { year: e.year } : {}) })),
    skills: s.skills,
    languages: s.languages.map((l) => {
      const m = LANG_RE.exec(l);
      return { language: (m?.[1] ?? l).trim(), level: (m?.[2] ?? "").trim() };
    }),
    certifications: [],
    links: s.contact?.links ?? [],
  };
  return { doc, contact: { name: s.name || undefined, email: s.contact?.email || undefined, phone: s.contact?.phone || undefined, location: s.contact?.location || undefined } };
}

export const toPdfOrder = (order: string[]): PdfSection[] => order.filter((k): k is PdfSection => ["summary", "experience", "education", "skills", "languages"].includes(k));
