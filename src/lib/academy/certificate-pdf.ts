import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { LEARN_COPY } from "./copy-learn";
import { fill, type AcademyLocale } from "./locale";

const W = 841.89; // A4 landscape
const H = 595.28;
const INK = rgb(0.09, 0.1, 0.16);
const GOLD = rgb(0.62, 0.5, 0.2);
const MUTED = rgb(0.38, 0.4, 0.46);
const PAPER = rgb(0.985, 0.972, 0.945);

/** The standard PDF fonts only draw Latin text. Anything else is replaced so a name with other characters never breaks the PDF. */
function safe(font: PDFFont, s: string) {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += "?";
    }
  }
  return out;
}

function centered(page: PDFPage, font: PDFFont, text: string, y: number, size: number, color = INK, spacing = 0) {
  const t = safe(font, text);
  const w = font.widthOfTextAtSize(t, size) + spacing * Math.max(0, t.length - 1);
  if (!spacing) return page.drawText(t, { x: (W - w) / 2, y, size, font, color });
  let x = (W - w) / 2;
  for (const ch of t) {
    page.drawText(ch, { x, y, size, font, color });
    x += font.widthOfTextAtSize(ch, size) + spacing;
  }
}

/** A geometric seal of our own: rings and an eight-point star. It must never look like an official or platform seal. */
function seal(page: PDFPage, cx: number, cy: number, r: number, font: PDFFont) {
  page.drawCircle({ x: cx, y: cy, size: r, borderColor: GOLD, borderWidth: 1.5 });
  page.drawCircle({ x: cx, y: cy, size: r - 5, borderColor: GOLD, borderWidth: 0.6 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    page.drawLine({ start: { x: cx + Math.cos(a) * 8, y: cy + Math.sin(a) * 8 }, end: { x: cx + Math.cos(a) * (r - 9), y: cy + Math.sin(a) * (r - 9) }, thickness: 0.6, color: GOLD });
  }
  page.drawCircle({ x: cx, y: cy, size: 15, color: PAPER, borderColor: GOLD, borderWidth: 0.8 });
  const t = "SOJI";
  const w = font.widthOfTextAtSize(t, 9);
  page.drawText(t, { x: cx - w / 2, y: cy - 3, size: 9, font, color: INK });
}

export type CertificateData = { name: string; code: string; issuedAt: Date; version: string; locale: AcademyLocale; verifyUrl: string };

export async function renderCertificatePdf(d: CertificateData): Promise<Uint8Array> {
  const c = LEARN_COPY[d.locale].cert;
  const doc = await PDFDocument.create();
  doc.setTitle(`${c.title} - ${d.code}`);
  doc.setAuthor("SOJI Academy");
  doc.setSubject(c.course);
  const page = doc.addPage([W, H]);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: PAPER });
  page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: INK, borderWidth: 1.4 });
  page.drawRectangle({ x: 30, y: 30, width: W - 60, height: H - 60, borderColor: GOLD, borderWidth: 0.6 });
  for (const [x, y] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]] as const) page.drawRectangle({ x: x - 5, y: y - 5, width: 10, height: 10, color: INK, rotate: degrees(0) });

  centered(page, sans, "SOJI ACADEMY", H - 82, 11, GOLD, 4);
  centered(page, serifBold, c.title, H - 128, 34);
  centered(page, italic, c.certifies, H - 176, 15, MUTED);
  // Long names shrink to fit between the frames.
  const name = safe(italic, d.name || "—");
  let size = 44;
  while (size > 20 && italic.widthOfTextAtSize(name, size) > W - 200) size -= 2;
  centered(page, italic, name, H - 232, size);
  page.drawLine({ start: { x: W / 2 - 170, y: H - 244 }, end: { x: W / 2 + 170, y: H - 244 }, thickness: 0.6, color: GOLD });
  centered(page, serif, c.passed, H - 280, 16, INK);
  centered(page, serifBold, c.course, H - 312, 22);
  const date = new Intl.DateTimeFormat(d.locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(d.issuedAt);
  centered(page, serif, fill(c.on, { date }), H - 342, 14, MUTED);
  centered(page, sans, `${fill(c.version, { v: d.version })}  ·  ${fill(c.code, { code: d.code })}`, H - 372, 9.5, MUTED);

  seal(page, 120, 120, 44, serifBold);

  const qr = QRCode.create(d.verifyUrl, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = 2.6;
  const qx = W - 66 - n * cell;
  const qy = 62;
  page.drawRectangle({ x: qx - 6, y: qy - 6, width: n * cell + 12, height: n * cell + 12, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.modules.get(r, col)) page.drawRectangle({ x: qx + col * cell, y: qy + (n - 1 - r) * cell, width: cell, height: cell, color: INK });
  const verifyLine = `${c.verifyAt} ${d.verifyUrl.replace(/^https?:\/\//, "")}`;
  page.drawText(safe(sans, verifyLine), { x: qx - 6 - sans.widthOfTextAtSize(verifyLine, 8.5) - 10, y: qy + 16, size: 8.5, font: sans, color: MUTED });

  // The honest line stays visible on the document itself.
  const words = c.disclaimer.split(" ");
  let line = "";
  const lines: string[] = [];
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (sans.widthOfTextAtSize(safe(sans, test), 8.5) > 370) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => page.drawText(safe(sans, l), { x: 190, y: 92 - i * 11, size: 8.5, font: sans, color: MUTED }));

  return doc.save();
}
