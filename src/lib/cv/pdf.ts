import { CV_ACCENTS, CV_TEMPLATES, CV_TEMPLATE_META, SIDE_SECTIONS, isCvAccent, isCvTemplate, type CvTemplate } from "./cv-options";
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
const WHITE = rgb(1, 1, 1);
const PALE = rgb(0xf3 / 255, 0xf4 / 255, 0xf6 / 255);
type Color = ReturnType<typeof rgb>;
/**
 * `serif`: Times instead of Helvetica (elegant). `center`: name, contacts and headings centred (elegant). `bar`: a small
 * filled block before each heading instead of a rule (bold). `ruleAccent`: the rule follows the picked accent colour.
 */
type Tpl = { margin: number; body: number; bulletLead: number; nameSz: number; accent: Color; rule: Color | null; ruleW: number; headSz: number; tracking: number; headGap: number; serif?: boolean; center?: boolean; bar?: boolean; ruleAccent?: boolean; datesAccent?: boolean };
const TEMPLATES: Record<CvTemplate, Tpl> = {
  classic: { margin: 51, body: 10.5, bulletLead: 14, nameSz: 18, accent: ACCENT, rule: ACCENT, ruleW: 0.6, headSz: 11, tracking: 0, headGap: 12, ruleAccent: true },
  compact: { margin: 40, body: 9.5, bulletLead: 12.5, nameSz: 17, accent: SLATE, rule: GRAY, ruleW: 0.5, headSz: 11, tracking: 0, headGap: 12 },
  modern: { margin: 56, body: 10.5, bulletLead: 15, nameSz: 22, accent: SLATE, rule: GRAY, ruleW: 1, headSz: 11, tracking: 0, headGap: 12 },
  executive: { margin: 54, body: 10.5, bulletLead: 14.5, nameSz: 20, accent: SLATE, rule: SLATE, ruleW: 0.4, headSz: 9.5, tracking: 0.6, headGap: 14, ruleAccent: true },
  minimal: { margin: 60, body: 10.5, bulletLead: 15.5, nameSz: 18, accent: BLACK, rule: null, ruleW: 0, headSz: 10.5, tracking: 0, headGap: 18 },
  elegant: { margin: 58, body: 11, bulletLead: 15, nameSz: 24, accent: SLATE, rule: GRAY, ruleW: 0.5, headSz: 10.5, tracking: 0.6, headGap: 16, serif: true, center: true },
  bold: { margin: 48, body: 10.5, bulletLead: 14.5, nameSz: 28, accent: rgb(0x37 / 255, 0x30 / 255, 0xa3 / 255), rule: null, ruleW: 0, headSz: 12, tracking: 0, headGap: 14, bar: true, datesAccent: true },
  banner: { margin: 48, body: 10.5, bulletLead: 14.5, nameSz: 24, accent: rgb(0x0f / 255, 0x76 / 255, 0x6e / 255), rule: GRAY, ruleW: 0.6, headSz: 11, tracking: 0, headGap: 12 },
  sidebar: { margin: 36, body: 10, bulletLead: 13.5, nameSz: 22, accent: SLATE, rule: GRAY, ruleW: 0.6, headSz: 10.5, tracking: 0, headGap: 12 },
  split: { margin: 40, body: 10, bulletLead: 13.5, nameSz: 22, accent: rgb(0x9f / 255, 0x12 / 255, 0x39 / 255), rule: null, ruleW: 0, headSz: 10.5, tracking: 0, headGap: 12, bar: true },
};
const hexColor = (h: string): Color => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);

export type PdfSection = "summary" | "experience" | "education" | "skills" | "languages" | "certifications" | "links";
export const DEFAULT_ORDER: PdfSection[] = ["summary", "experience", "education", "skills", "languages", "certifications", "links"];
export type PdfOptions = {
  order?: PdfSection[];
  mode: "draft" | "final";
  country: string;
  title?: string;
  template?: CvTemplate;
  /** Section titles in the document language (default English). */ labels?: CvSectionLabels;
  /** CV Studio: the picked accent colour (CV_ACCENTS key); none = the model's own. */ accent?: string | null;
};

/**
 * Text-only CV (no images or icons), real text layer. One column for most models; "banner" adds a coloured header band
 * and "sidebar" / "split" a second column (CV_TEMPLATE_META). Draft mode highlights the markers still to fill and adds
 * a footer; final mode is the same layout without them.
 */
export async function buildCvPdf(doc: CvDoc, contact: Contact, opts: PdfOptions): Promise<Uint8Array> {
  const tplKey: CvTemplate = opts.template && isCvTemplate(opts.template) ? opts.template : "classic";
  const base = TEMPLATES[tplKey];
  const pick = opts.accent && isCvAccent(opts.accent) ? hexColor(CV_ACCENTS[opts.accent]) : null;
  const T: Tpl = pick ? { ...base, accent: pick, rule: base.ruleAccent ? pick : base.rule } : base;
  const layout = CV_TEMPLATE_META[tplKey].layout;
  const LB = opts.labels ?? CV_SECTION_LABELS.en;
  const margin = T.margin;
  const pdf = await PDFDocument.create();
  // Helvetica / Times (standard PDF fonts): every reader has them, text stays plain and selectable, nothing is embedded.
  // They cover Western European letters; other characters fall back to their base letter, or "?".
  const regular = await pdf.embedFont(T.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const semi = await pdf.embedFont(T.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const charset = new Set(regular.getCharacterSet());
  const safeChar = (c: string) => {
    if (charset.has(c.codePointAt(0)!)) return c;
    if (c === "\u2013" || c === "\u2014" || c === "\u2212") return "-";
    const base = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return base && charset.has(base.codePointAt(0)!) ? base : "?";
  };
  const safe = (s: string) => Array.from(s.normalize("NFC")).map(safeChar).join("");
  const width = (f: PDFFont, s: string, sz: number) => f.widthOfTextAtSize(s, sz);

  const size = ["US", "CA"].includes(opts.country) ? LETTER : A4;
  const [W, H] = size;

  // Columns. Two-column models: the side column is a full-height band (dark on the left, pale on the right).
  const SIDE_W = 182;
  const GUT = 22;
  type Col = { x: number; w: number; ink: Color; soft: Color; head: Color; rule: Color | null };
  const mainCol: Col =
    layout === "sidebar"
      ? { x: SIDE_W + GUT, w: W - SIDE_W - GUT - margin, ink: INK, soft: SOFT, head: T.accent, rule: T.rule }
      : layout === "split"
        ? { x: margin, w: W - margin - SIDE_W - GUT, ink: INK, soft: SOFT, head: T.accent, rule: T.rule }
        : { x: margin, w: W - margin * 2, ink: INK, soft: SOFT, head: T.accent, rule: T.rule };
  const sideCol: Col | null =
    layout === "sidebar"
      ? { x: 20, w: SIDE_W - 40, ink: WHITE, soft: rgb(0.86, 0.88, 0.92), head: WHITE, rule: rgb(1, 1, 1) }
      : layout === "split"
        ? { x: W - SIDE_W + 16, w: SIDE_W - 32, ink: INK, soft: SOFT, head: T.accent, rule: null }
        : null;
  let col = mainCol;

  const pages: PDFPage[] = [];
  let pi = -1;
  let page!: PDFPage;
  let y = 0;
  let bandBottom = 0; // banner: where the coloured band ends on page 1
  const decorate = (p: PDFPage) => {
    if (layout === "sidebar") p.drawRectangle({ x: 0, y: 0, width: SIDE_W, height: H, color: T.accent });
    if (layout === "split") p.drawRectangle({ x: W - SIDE_W, y: 0, width: SIDE_W, height: H, color: PALE });
    if (opts.mode === "draft") p.drawText("Draft - fill the highlighted fields", { x: mainCol.x, y: 24, size: 8, font: regular, color: SOFT });
  };
  const top = () => (pi === 0 && bandBottom ? bandBottom - 18 : H - margin);
  const newPage = () => {
    pi += 1;
    if (!pages[pi]) {
      const p = pdf.addPage(size);
      decorate(p);
      pages.push(p);
    }
    page = pages[pi]!;
    y = top();
  };
  newPage();
  const need = (h: number) => {
    if (y - h < margin) newPage();
  };

  /** Wraps and draws words in the current column; advances y. */
  const paragraph = (text: string, o: { font?: PDFFont; sz?: number; indent?: number; lead?: number; color?: Color; bullet?: boolean; center?: boolean }) => {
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
      if (first && o.bullet) page.drawText("\u2022", { x: col.x + indent - 10, y, size: sz, font, color: o.color ?? col.ink });
      first = false;
      let x = col.x + indent + (o.center ? Math.max(0, (col.w - indent - lineW) / 2) : 0);
      line.forEach((w, i) => {
        x += gap(w, i);
        const ww = width(font, w.t, sz);
        if (w.marker && opts.mode === "draft") {
          const next = line[i + 1];
          const bridge = next?.marker && !next.glue ? space : 0;
          page.drawRectangle({ x: x - 1, y: y - 2.5, width: ww + 2 + bridge, height: sz + 3, color: HILITE });
        }
        page.drawText(w.t, { x, y, size: sz, font, color: o.color ?? col.ink });
        x += ww;
      });
      line = [];
      lineW = 0;
    };
    for (const w of ws) {
      const ww = width(font, w.t, sz);
      if (line.length && lineW + (w.glue ? 0 : space) + ww > col.w - indent) flush();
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
    const tw = width(semi, t, T.headSz) + t.length * T.tracking;
    const center = T.center && col === mainCol;
    let x = center ? col.x + (col.w - tw) / 2 : col.x;
    if (T.bar) {
      page.drawRectangle({ x, y: y - 1, width: 4, height: T.headSz + 1, color: col === sideCol && layout === "sidebar" ? WHITE : T.accent });
      x += 10;
    }
    const color = T.bar && col === mainCol ? col.ink : col.head;
    if (T.tracking) {
      // Spaced capitals through the PDF character-spacing operator: one text run. Kept at 0.6 pt: from about 1 pt, text
      // extraction (pdf.js, many ATS) starts reading "E X P E R I E N C E" (tested in labels.test.ts).
      page.pushOperators(setCharacterSpacing(T.tracking));
      page.drawText(t, { x, y, size: T.headSz, font: semi, color });
      page.pushOperators(setCharacterSpacing(0));
    } else page.drawText(t, { x, y, size: T.headSz, font: semi, color });
    y -= 4;
    if (col.rule && T.rule) page.drawLine({ start: { x: col.x, y }, end: { x: col.x + col.w, y }, thickness: T.ruleW, color: col === mainCol ? T.rule : col.rule, opacity: col === mainCol ? 1 : 0.5 });
    y -= 2;
  };

  // Header: name and contact line. Unfilled contact fields are markers in draft mode so the person sees what is missing.
  const name = contact.name ?? (opts.mode === "draft" ? "[ADD: your full name]" : "");
  const reachParts = [contact.email ?? (opts.mode === "draft" ? "[ADD: email]" : ""), contact.phone, contact.location].filter(Boolean) as string[];
  const reach = reachParts.join("  |  ");
  if (layout === "banner") {
    // Coloured band across the top of page 1: name, contacts and headline in white.
    const lines = (f: PDFFont, s: string, sz: number) => Math.max(1, Math.ceil(width(f, safe(s), sz) / (W - margin * 2)));
    const h = 26 + (name ? T.nameSz + 6 : 0) + (reach ? lines(regular, reach, 9.5) * 13.3 : 0) + (doc.headline ? 6 + lines(semi, doc.headline, 12) * 16.8 : 0) + 22;
    bandBottom = H - h;
    page.drawRectangle({ x: 0, y: bandBottom, width: W, height: h, color: T.accent });
    y = H - 26;
    if (name) paragraph(name, { font: semi, sz: T.nameSz, color: WHITE, lead: T.nameSz + 6 });
    if (reach) paragraph(reach, { sz: 9.5, color: rgb(0.92, 0.94, 0.97) });
    if (doc.headline) {
      y -= 6;
      paragraph(doc.headline, { font: semi, sz: 12, color: WHITE });
    }
    y = top();
  } else {
    if (name) paragraph(name, { font: semi, sz: T.nameSz, color: T.accent, lead: T.nameSz + 6, center: T.center });
    // Two-column models print the contacts in the side column instead.
    if (reach && !sideCol) paragraph(reach, { sz: 9.5, color: SOFT, center: T.center });
    if (doc.headline) {
      y -= 4;
      paragraph(doc.headline, { font: semi, sz: 12, center: T.center });
    }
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
        const right = col.x + col.w;
        let x = col.x;
        need(16);
        let lineY = y - 14.5;
        for (const w of ws) {
          const ww = width(semi, w.t, 10.5);
          if (x + ww > right - dw - 8 && x > col.x) {
            x = col.x;
            lineY -= 14.5;
          } else if (x > col.x && !w.glue) x += space;
          page.drawText(w.t, { x, y: lineY, size: 10.5, font: semi, color: col.ink });
          x += ww;
        }
        page.drawText(dates, { x: right - dw, y: y - 14.5, size: 9.5, font: regular, color: T.datesAccent ? T.accent : col.soft });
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
      // A narrow side column lists a short set one per line; otherwise one comma-separated paragraph.
      if (col === sideCol && doc.skills.length <= 14) for (const k of doc.skills) paragraph(k, { lead: 13 });
      else paragraph(doc.skills.join(", "), {});
    },
    languages: () => {
      if (!doc.languages.length) return;
      section(LB.languages);
      if (col === sideCol) for (const l of doc.languages) paragraph(`${l.language} (${l.level})`, { lead: 13 });
      else paragraph(doc.languages.map((l) => `${l.language} (${l.level})`).join(", "), {});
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
  if (!sideCol) for (const key of order) drawers[key]();
  else {
    const side = new Set<string>(SIDE_SECTIONS);
    // Main column first (the text order a parser reads), then the side column from the top of page 1.
    for (const key of order) if (!side.has(key)) drawers[key]();
    col = sideCol;
    pi = -1;
    newPage();
    y = H - margin;
    if (reachParts.length) {
      section(LB.contact ?? "Contact");
      for (const r of reachParts) paragraph(r, { sz: 9.5, lead: 13 });
    }
    for (const key of order) if (side.has(key)) drawers[key]();
  }

  pdf.setTitle(safe(contact.name ? `${contact.name} - CV` : "CV"));
  pdf.setAuthor(safe(contact.name ?? "SOJI CV Rebuild"));
  pdf.setSubject("Curriculum vitae");
  pdf.setCreator("SOJI CV Rebuild");
  pdf.setProducer("SOJI");
  return pdf.save();
}
