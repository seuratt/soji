import { zipSync, strToU8 } from "fflate";
import { CvAnalysisResult } from "@/lib/cv/schema";
import type { CvDoc, Contact, CvSectionLabels } from "@/lib/cv/render";
import { CV_ACCENTS, isCvAccent, normalizeOrder, type CvSectionKey, type CvTemplate } from "@/lib/cv/cv-options";

/**
 * CV versions (APP-063): the document format is the one the CV Review already uses for its PDF and checker (CvDoc),
 * so a version can be exported with the same PDF builder. Built only from the person's own profile: nothing is invented.
 */
export const cvDocSchema = CvAnalysisResult.shape.improvedCv;

type ProfileRows = {
  headline: string | null;
  summary: string | null;
  experiences: { title: string; company: string | null; startDate: string | null; endDate: string | null; current: boolean; bullets: unknown }[];
  education: { school: string; degree: string | null; endDate: string | null }[];
  skills: { name: string }[];
  languages: { code: string; level: string }[];
  certificates: { name: string; issuer: string | null }[];
  links: { url: string }[];
};

const cut = (s: string | null | undefined, n: number) => (s ?? "").slice(0, n);
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function profileToDoc(p: ProfileRows, presentWord: string, languageName: (code: string) => string, nativeWord: string): CvDoc {
  return {
    headline: cut(p.headline, 120),
    summary: cut(p.summary, 600),
    experience: p.experiences.slice(0, 12).map((e) => ({
      company: cut(e.company, 120),
      title: cut(e.title, 120),
      start: cut(e.startDate, 20),
      end: e.current ? presentWord : cut(e.endDate, 20),
      bullets: arr<string>(e.bullets).slice(0, 8).map((b) => cut(b, 300)),
    })),
    education: p.education.slice(0, 8).map((e) => ({ institution: cut(e.school, 140), degree: cut(e.degree, 140), ...(e.endDate ? { year: e.endDate.slice(0, 4) } : {}) })),
    skills: p.skills.slice(0, 30).map((s) => cut(s.name, 60)),
    languages: p.languages.slice(0, 10).map((l) => ({ language: languageName(l.code), level: l.level === "native" ? nativeWord : l.level })),
    certifications: p.certificates.slice(0, 10).map((c) => [c.name, c.issuer].filter(Boolean).join(" · ").slice(0, 140)),
    links: p.links.slice(0, 6).map((l) => l.url),
  } as CvDoc;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Word has no layouts here: the five models (spec CV IA §5.2) only change the font, heading size, heading colour and letter spacing.
 * classic: Calibri, blue headings · compact: Arial, smaller · modern: Calibri, slate, larger name · executive: Georgia, spaced capitals · minimal: Arial, black.
 */
export const DOCX_STYLES: Record<CvTemplate, { font: string; body: number; head: number; name: number; color: string; spacing: number }> = {
  classic: { font: "Calibri", body: 21, head: 22, name: 36, color: "2F5FE0", spacing: 0 },
  compact: { font: "Arial", body: 19, head: 20, name: 32, color: "1F2937", spacing: 0 },
  modern: { font: "Calibri", body: 21, head: 22, name: 44, color: "1F2937", spacing: 0 },
  executive: { font: "Georgia", body: 21, head: 19, name: 40, color: "1F2937", spacing: 30 },
  minimal: { font: "Arial", body: 21, head: 21, name: 36, color: "000000", spacing: 0 },
  // CV Studio models: Word stays one column (the side column and the band are PDF only); font and colour follow the model.
  elegant: { font: "Georgia", body: 22, head: 20, name: 46, color: "1F2937", spacing: 20 },
  bold: { font: "Arial", body: 21, head: 24, name: 52, color: "3730A3", spacing: 0 },
  banner: { font: "Calibri", body: 21, head: 22, name: 46, color: "0F766E", spacing: 0 },
  sidebar: { font: "Calibri", body: 20, head: 21, name: 42, color: "1F2937", spacing: 0 },
  split: { font: "Arial", body: 20, head: 21, name: 42, color: "9F1239", spacing: 0 },
};

/** Minimal, valid .docx (WordprocessingML) from a CvDoc: headings bold, bullets as "•" lines. Opens in Word, Pages, Google Docs. */
export function buildDocx(doc: CvDoc, contact: Contact, labels: Omit<CvSectionLabels, "summary"> & { summary?: string }, template: CvTemplate = "classic", order?: readonly string[] | null, accent?: string | null): Uint8Array {
  const own = DOCX_STYLES[template] ?? DOCX_STYLES.classic;
  const st = accent && isCvAccent(accent) ? { ...own, color: CV_ACCENTS[accent].slice(1).toUpperCase() } : own;
  const font = `<w:rFonts w:ascii="${st.font}" w:hAnsi="${st.font}" w:cs="${st.font}"/>`;
  const p = (text: string, o: { bold?: boolean; size?: number; space?: number; color?: string; spacing?: number } = {}) =>
    `<w:p><w:pPr><w:spacing w:after="${o.space ?? 80}"/></w:pPr><w:r><w:rPr>${font}${o.bold ? "<w:b/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.spacing ? `<w:spacing w:val="${o.spacing}"/>` : ""}<w:sz w:val="${o.size ?? st.body}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
  const h = (text: string) => p(text.toUpperCase(), { bold: true, size: st.head, space: 120, color: st.color, spacing: st.spacing });
  const parts: string[] = [];
  if (contact.name) parts.push(p(contact.name, { bold: true, size: st.name, space: 60, color: template === "minimal" ? undefined : st.color }));
  const line = [contact.email, contact.phone, contact.location].filter(Boolean).join(" · ");
  if (line) parts.push(p(line, { space: 160, size: st.body - 2 }));
  if (doc.headline) parts.push(p(doc.headline, { bold: true, size: 24 }));
  const sections: Record<CvSectionKey, () => void> = {
    summary: () => {
      if (!doc.summary) return;
      if (labels.summary) parts.push(h(labels.summary));
      // APP-557: blank lines split paragraphs (a cover letter); a CV summary is one paragraph as before.
      for (const t of doc.summary.split(/\n\s*\n/)) parts.push(p(t.replace(/\s*\n\s*/g, " ").trim(), { space: 200 }));
    },
    experience: () => {
      if (!doc.experience.length) return;
      parts.push(h(labels.experience));
      for (const e of doc.experience) {
        parts.push(p([e.title, e.company].filter(Boolean).join(" · "), { bold: true, space: 20 }));
        if (e.start || e.end) parts.push(p([e.start, e.end].filter(Boolean).join(" – "), { size: st.body - 3, space: 40 }));
        for (const b of e.bullets) parts.push(p(`• ${b}`, { space: 20 }));
        parts.push(p("", { space: 80 }));
      }
    },
    education: () => {
      if (!doc.education.length) return;
      parts.push(h(labels.education));
      for (const e of doc.education) parts.push(p([e.degree, e.institution, e.year].filter(Boolean).join(" · ")));
    },
    skills: () => {
      if (doc.skills.length) parts.push(h(labels.skills), p(doc.skills.join(", ")));
    },
    languages: () => {
      if (doc.languages?.length) parts.push(h(labels.languages), p(doc.languages.map((l) => [l.language, l.level].filter(Boolean).join(" (") + (l.level ? ")" : "")).join(", ")));
    },
    certifications: () => {
      if (!doc.certifications?.length) return;
      parts.push(h(labels.certifications));
      for (const c of doc.certifications) parts.push(p(c));
    },
    links: () => {
      if (!doc.links?.length) return;
      parts.push(h(labels.links));
      for (const u of doc.links) parts.push(p(u));
    },
  };
  for (const k of normalizeOrder(order)) sections[k]();
  const body = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${parts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipSync({
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    ),
    "word/document.xml": strToU8(body),
  });
}

/**
 * The editor only rewords and reorders (spec 2026-11-12 §3): roles may change order but not company, title, dates or place;
 * education, languages, certificates and links stay exactly as they were. Checked on the server on every save.
 */
export function sameFacts(before: CvDoc, after: CvDoc): boolean {
  const key = (e: CvDoc["experience"][number]) => [e.company, e.title, e.start, e.end, e.location ?? ""].map((x) => x.trim()).join("\u0001");
  const a = before.experience.map(key).sort();
  const b = after.experience.map(key).sort();
  const eq = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  return eq(a, b) && eq(before.education, after.education) && eq(before.languages, after.languages) && eq(before.certifications, after.certifications) && eq(before.links, after.links);
}
