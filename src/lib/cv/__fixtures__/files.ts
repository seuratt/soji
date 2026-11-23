import { PDFDocument, StandardFonts } from "pdf-lib";
import { zipSync, strToU8 } from "fflate";

/** Builds a small text PDF from lines. Used by tests only. */
export async function makeTextPdf(text: string, opts: { pages?: number } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const lines = text.split("\n");
  const perPage = Math.ceil(lines.length / (opts.pages ?? 1));
  for (let p = 0; p < (opts.pages ?? 1); p++) {
    const page = doc.addPage([595, 842]);
    lines.slice(p * perPage, (p + 1) * perPage).forEach((l, i) => page.drawText(l.replace(/[^\x20-\x7E]/g, "?"), { x: 40, y: 800 - i * 14, size: 10, font }));
  }
  return new Uint8Array(await doc.save());
}

export async function makeBlankPdf() {
  const doc = await PDFDocument.create();
  doc.addPage([595, 842]);
  return new Uint8Array(await doc.save());
}

export function makeDocx(text: string, opts: { macro?: boolean } = {}) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const body = text.split("\n").map((l) => `<w:p><w:r><w:t>${esc(l)}</w:t></w:r></w:p>`).join("");
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8("<Types/>"),
    "word/document.xml": strToU8(`<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>`),
  };
  if (opts.macro) files["word/vbaProject.bin"] = strToU8("macro");
  return zipSync(files);
}
