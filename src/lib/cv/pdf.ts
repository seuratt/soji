import { CV_TEMPLATES, isCvTemplate, type CvTemplate } from "./cv-options";
import { PDFDocument, StandardFonts, rgb, setCharacterSpacing, type PDFFont, type PDFPage } from "pdf-lib";
import { MARKER_RE } from "./validate";
import { CV_SECTION_LABELS, type CvDoc, type Contact, type CvSectionLabels } from "./render";

const INK = rgb(0x14 / 255, 0x16 / 255, 0x1c / 255);
const ACCENT = rgb(0x2f / 255, 0x5f / 255, 0xe0 / 255);
const SOFT = rgb(0x55 / 255, 0x5b / 255, 0x6e / 255);
const HILITE = rgb(1, 0.93, 0.45);

const A4: [number, number] = [595.28, 841.89];
const LETTER: [number, number] = [612, 792];

/** `glue`: no whitespace before this word in the source, so it is drawn right against the previous one ("[ADD: x]." keeps its dot). */
type Word = { t: string; marker: boolean; glue: boolean };

/** Splits a string into words; every word inside an [ADD: ...] marker is flagged so a draft can highlight it. */
function words(s: string): Word[] {
  const out: Word[] = [];
  const push = (from: number, to: number, marker: boolean) => {
    const seg = s.slice(from, to);
    for (const m of seg.matchAll(/\S+/g)) {
      const at = from + (m.index ?? 0);
      out.push({ t: m[0], marker, glue: at > 0 && !/\s/.test(s[at - 1]) });
    }
  };
  let last = 0;
  for (const m of s.matchAll(MARKER_RE)) {
    push(last, m.index ?? 0, false);
    // words inside the marker: only the first one can be glued to what came before
    const start = m.index ?? 0;
    for (const w of m[0].matchAll(/\S+/g)) {
      const at = start + (w.index ?? 0);
      out.push({ t: w[0], marker: true, glue: at > 0 && !/\s/.test(s[at - 1]) });
    }
    last = start + m[0].length;
  }
  push(last, s.length, false);
  return out;
}

export { CV_TEMPLATES, isCvTemplate, type CvTemplate };
/** Public CV Review flow: unchanged list (spec CV IA §5.1 — do not widen the public flow). */
export type PdfTemplate = "classic" | "compact" | "modern";
export const PDF_TEMPLATES: PdfTemplate[] = ["classic", "compact", "modern"];
/**
 * One-column layouts with the same text layer and structure: only size, spacing, colour and heading style differ, so every one
 * reads the same to a parser. executive: spaced capitals over a thin rule; minimal: black only, more air.
 */
const SLATE = rgb(0x1f / 255, 0x29 / 255, 0x37 / 255);
const GRAY = rgb(0xb8 / 255, 0xbd / 255, 0xc7 / 255);
const BLACK = rgb(0, 0, 0);
type Tpl = { margin: number; body: number; bulletLead: number; nameSz: number; accent: ReturnType<typeof rgb>; rule: ReturnType<typeof rgb> | null; ruleW: number; headSz: number; tracking: number; headGap: number };
const TEMPLATES: Record<CvTemplate, Tpl> = {
  classic: { margin: 51, body: 10.5, bulletLead: 14, nameSz: 18, accent: ACCENT, rule: ACCENT, ruleW: 0.6, headSz: 11, tracking: 0, headGap: 12 },
  compact: { margin: 40, body: 9.5, bulletLead: 12.5, nameSz: 17, accent: SLATE, rule: GRAY, ruleW: 0.5, headSz: 11, tracking: 0, headGap: 12 },
  modern: { margin: 56, body: 10.5, bulletLead: 15, nameSz: 22, accent: SLATE, rule: GRAY, ruleW: 1, headSz: 11, tracking: 0, headGap: 12 },
  executive: { margin: 54, body: 10.5, bulletLead: 14.5, nameSz: 20, accent: SLATE, rule: SLATE, ruleW: 0.4, headSz: 9.5, tracking: 0.6, headGap: 14 },
  minimal: { margin: 60, body: 10.5, bulletLead: 15.5, nameSz: 18, accent: BLACK, rule: null, ruleW: 0, headSz: 10.5, tracking: 0, headGap: 18 },
};

export type PdfSection = "summary" | "experience" | "education" | "skills" | "languages" | "certifications" | "links";
export const DEFAULT_ORDER: PdfSection[] = ["summary", "experience", "education", "skills", "languages", "certifications", "links"];
export type PdfOptions = { order?: PdfSection[]; mode: "draft" | "final"; country: string; title?: string; template?: CvTemplate; /** Section titles in the document language (default English). */ labels?: CvSectionLabels };

/**
 * One-column, text-only CV (no tables, images or icons), real text layer. Draft mode highlights the markers still to fill
 * and adds a footer; final mode is the same layout without them.
 */
export async function buildCvPdf(doc: CvDoc, contact: Contact, opts: PdfOptions): Promise<Uint8Array> {
  const T = TEMPLATES[opts.template && isCvTemplate(opts.template) ? opts.template : "classic"];
  const LB = opts.labels ?? CV_SECTION_LABELS.en;
  const margin = T.margin;
  const pdf = await PDFDocument.create();
  // Helvetica (standard PDF font): every reader has it, text stays plain and selectable, and nothing heavy is embedded.
  // It covers Western European letters; other characters fall back to their base letter, or "?".
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const semi = await pdf.embedFont(StandardFonts.HelveticaBold);
  const charset = new Set(regular.getCharacterSet());
  const safeChar = (c: string) => {
    if (charset.has(c.codePointAt(0)!)) return c;
    if (c === "\u2013" || c === "\u2014" || c === "\u2212") return "-";
    const base = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return base && charset.has(base.codePointAt(0)!) ? base : "?";
  };
  const safe = (s: string) => Array.from(s.normalize("NFC")).map(safeChar).join("");

  const size = ["US", "CA"].includes(opts.country) ? LETTER : A4;
  const [W, H] = size;
  const maxW = W - margin * 2;
  let page!: PDFPage;
  let y = 0;
  const newPage = () => {
    page = pdf.addPage(size);
    y = H - margin;
    if (opts.mode === "draft") page.drawText("Draft - fill the highlighted fields", { x: margin, y: 24, size: 8, font: regular, color: SOFT });
  };
  newPage();
  const need = (h: number) => {
    if (y - h < margin) newPage();
  };

  const width = (f: PDFFont, s: string, sz: number) => f.widthOfTextAtSize(s, sz);

  /** Wraps and draws words; returns nothing, advances y. */
  const paragraph = (text: string, o: { font?: PDFFont; sz?: number; indent?: number; lead?: number; color?: ReturnType<typeof rgb>; bullet?: boolean }) => {
    const font = o.font ?? regular;
    const sz = o.sz ?? T.body;
    const lead = o.lead ?? sz * 1.4;
    const indent = o.indent ?? 0;
    const ws = words(safe(text));
    const space = width(font, " ", sz);
    let line: Word[] = [];
    let lineW = 0;
    let first = true;
    const gap = (w: Word, i: number) => (i > 0 && !w.glue ? space : 0);
    const flush = () => {
      if (!line.length) return;
      need(lead);
      y -= lead;
      if (first && o.bullet) page.drawText("\u2022", { x: margin + indent - 10, y, size: sz, font, color: INK });
      first = false;
      let x = margin + indent;
      line.forEach((w, i) => {
        x += gap(w, i);
        const ww = width(font, w.t, sz);
        if (w.marker && opts.mode === "draft") {
          const next = line[i + 1];
          const bridge = next?.marker && !next.glue ? space : 0;
          page.drawRectangle({ x: x - 1, y: y - 2.5, width: ww + 2 + bridge, height: sz + 3, color: HILITE });
        }
        page.drawText(w.t, { x, y, size: sz, font, color: o.color ?? INK });
        x += ww;
      });
      line = [];
      lineW = 0;
    };
    for (const w of ws) {
      const ww = width(font, w.t, sz);
      if (line.length && lineW + (w.glue ? 0 : space) + ww > maxW - indent) flush();
      lineW += gap(w, line.length) + ww;
      line.push(w);
    }
    flush();
  };

  const section = (title: string) => {
    need(40);
    y -= T.headGap;
    y -= 11;
    const t = safe(title.toUpperCase());
    if (T.tracking) {
      // Spaced capitals through the PDF character-spacing operator: one text run. Kept at 0.6 pt: from about 1 pt, text
      // extraction (pdf.js, many ATS) starts reading "E X P E R I E N C E" (tested in labels.test.ts).
      page.pushOperators(setCharacterSpacing(T.tracking));
      page.drawText(t, { x: margin, y, size: T.headSz, font: semi, color: T.accent });
      page.pushOperators(setCharacterSpacing(0));
    } else page.drawText(t, { x: margin, y, size: T.headSz, font: semi, color: T.accent });
    y -= 4;
    if (T.rule) page.drawLine({ start: { x: margin, y }, end: { x: W - margin, y }, thickness: T.ruleW, color: T.rule });
    y -= 2;
  };

  // Header: name and contact line. Unfilled contact fields are markers in draft mode so the person sees what is missing.
  const name = contact.name ?? (opts.mode === "draft" ? "[ADD: your full name]" : "");
  if (name) paragraph(name, { font: semi, sz: T.nameSz, color: T.accent, lead: T.nameSz + 6 });
  const reach = [contact.email ?? (opts.mode === "draft" ? "[ADD: email]" : ""), contact.phone, contact.location].filter(Boolean).join("  |  ");
  if (reach) paragraph(reach, { sz: 9.5, color: SOFT });
  if (doc.headline) {
    y -= 4;
    paragraph(doc.headline, { font: semi, sz: 12 });
  }

  const drawers: Record<PdfSection, () => void> = {
    summary: () => {
      if (!doc.summary) return;
      // APP-557: an empty label (a cover letter) draws no heading; blank lines split paragraphs (CV summaries have none).
      if (LB.summary) section(LB.summary);
      doc.summary.split(/\n\s*\n/).forEach((t, i) => {
        if (i) y -= 6;
        paragraph(t.replace(/\s*\n\s*/g, " ").trim(), {});
      });
    },
    experience: () => {
      if (!doc.experience.length) return;
      section(LB.experience);
      for (const e of doc.experience) {
        need(48);
        y -= 5;
        const dates = safe(`${e.start} - ${e.end}`);
        const dw = width(regular, dates, 9.5);
        const head = safe(`${e.title}${e.company ? `, ${e.company}` : ""}${e.location ? ` (${e.location})` : ""}`);
        // head can be long: wrap in the width left of the dates
        const ws = words(head);
        const space = width(semi, " ", 10.5);
        let x = margin;
        need(16);
        let lineY = y - 14.5;
        for (const w of ws) {
          const ww = width(semi, w.t, 10.5);
          if (x + ww > W - margin - dw - 8 && x > margin) {
            x = margin;
            lineY -= 14.5;
          } else if (x > margin && !w.glue) x += space;
          page.drawText(w.t, { x, y: lineY, size: 10.5, font: semi, color: INK });
          x += ww;
        }
        page.drawText(dates, { x: W - margin - dw, y: y - 14.5, size: 9.5, font: regular, color: SOFT });
        y = lineY;
        for (const b of e.bullets) paragraph(b, { indent: 12, bullet: true, lead: T.bulletLead });
      }
    },
    education: () => {
      if (!doc.education.length) return;
      section(LB.education);
      for (const e of doc.education) paragraph(`${e.degree}, ${e.institution}${e.year ? ` (${e.year})` : ""}`, {});
    },
    skills: () => {
      if (!doc.skills.length) return;
      section(LB.skills);
      paragraph(doc.skills.join(", "), {});
    },
    languages: () => {
      if (!doc.languages.length) return;
      section(LB.languages);
      paragraph(doc.languages.map((l) => `${l.language} (${l.level})`).join(", "), {});
    },
    certifications: () => {
      if (!doc.certifications.length) return;
      section(LB.certifications);
      for (const c of doc.certifications) paragraph(c, { indent: 12, bullet: true, lead: T.bulletLead });
    },
    links: () => {
      if (!doc.links.length) return;
      section(LB.links);
      for (const l of doc.links) paragraph(l, {});
    },
  };
  const order = [...(opts.order ?? []).filter((k, i, a) => k in drawers && a.indexOf(k) === i), ...DEFAULT_ORDER.filter((k) => !(opts.order ?? []).includes(k))];
  for (const key of order) drawers[key]();

  pdf.setTitle(safe(contact.name ? `${contact.name} - CV` : "CV"));
  pdf.setAuthor(safe(contact.name ?? "SOJI CV Rebuild"));
  pdf.setSubject("Curriculum vitae");
  pdf.setCreator("SOJI CV Rebuild");
  pdf.setProducer("SOJI");
  return pdf.save();
}
