import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { getPayIndex, MIN_N, usd, type PayStat } from "@/lib/pay-index";
import { SITE_URL } from "@/lib/site";

const W = 595;
const H = 842;
const M = 48;
const INK = rgb(0.07, 0.09, 0.15);
const MUTED = rgb(0.42, 0.45, 0.52);
const ACCENT = rgb(0.31, 0.27, 0.9);
const LINE = rgb(0.88, 0.89, 0.93);

/** The Pay Index as a short PDF, built from the live numbers. Every figure comes from the site's own data. */
export async function buildPayIndexPdf() {
  const data = await getPayIndex("en");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const date = new Date().toISOString().slice(0, 10);
  let n = 0;

  const page = () => {
    const p = doc.addPage([W, H]);
    n++;
    p.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: ACCENT });
    p.drawText("SOJI Pay Index", { x: M, y: H - 34, size: 10, font: bold, color: ACCENT });
    p.drawText(`Updated ${date}`, { x: W - M - 80, y: H - 34, size: 9, font, color: MUTED });
    p.drawText(`${SITE_URL.replace("https://", "")}/pay-index  -  page ${n}`, { x: M, y: 28, size: 8, font, color: MUTED });
    return p;
  };

  const text = (p: PDFPage, s: string, x: number, y: number, size = 10, f: PDFFont = font, color = INK, maxW = W - 2 * M) => {
    // simple word wrap; returns the next free y
    const words = s.split(" ");
    let line = "";
    let cy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(test, size) > maxW && line) {
        p.drawText(line, { x, y: cy, size, font: f, color });
        cy -= size * 1.45;
        line = w;
      } else line = test;
    }
    if (line) p.drawText(line, { x, y: cy, size, font: f, color });
    return cy - size * 1.45;
  };

  const table = (p: PDFPage, y: number, head: string[], rows: string[][], widths: number[]) => {
    let cy = y;
    let x = M;
    head.forEach((h, i) => {
      p.drawText(h, { x: x + 2, y: cy, size: 8.5, font: bold, color: MUTED });
      x += widths[i];
    });
    cy -= 8;
    p.drawLine({ start: { x: M, y: cy }, end: { x: W - M, y: cy }, thickness: 0.6, color: LINE });
    cy -= 15;
    for (const r of rows) {
      x = M;
      r.forEach((c, i) => {
        p.drawText(c.slice(0, i === 0 ? 34 : 18), { x: x + 2, y: cy, size: 10, font: i === 0 ? bold : font, color: INK });
        x += widths[i];
      });
      cy -= 6;
      p.drawLine({ start: { x: M, y: cy }, end: { x: W - M, y: cy }, thickness: 0.4, color: LINE });
      cy -= 14;
    }
    return cy;
  };

  const range = (s: PayStat) => `${usd(s.p25)} - ${usd(s.p75)}`;
  const o = data.overall;

  // 1. Summary
  let p = page();
  p.drawText("What AI training", { x: M, y: H - 120, size: 30, font: bold, color: INK });
  p.drawText("actually pays", { x: M, y: H - 154, size: 30, font: bold, color: INK });
  let y = text(p, "Hourly pay advertised on open remote roles tracked by SOJI, by field and platform, with the sample size behind every number.", M, H - 190, 12, font, MUTED);
  if (o) {
    y -= 14;
    const stats: [string, string][] = [
      ["Roles with pay shown", String(o.n)],
      ["Median per hour", usd(o.median)],
      ["Typical range (middle 50%)", range(o)],
      ["Top 10% start at", usd(o.top)],
    ];
    stats.forEach(([label, value], i) => {
      const x = M + (i % 2) * 250;
      const sy = y - Math.floor(i / 2) * 86;
      p.drawRectangle({ x, y: sy - 58, width: 235, height: 70, borderColor: LINE, borderWidth: 1, color: rgb(0.97, 0.97, 0.99) });
      p.drawText(label, { x: x + 14, y: sy - 8, size: 9, font, color: MUTED });
      p.drawText(value, { x: x + 14, y: sy - 38, size: 22, font: bold, color: ACCENT });
    });
    y -= 190;
  }
  y = text(p, "How to read it", M, y, 13, bold);
  y = text(p, "These are advertised rates, not what workers actually earn. Pay depends on the project, the hours available and your profile. Use the figures to compare roles, then confirm the details on the platform before you apply.", M, y, 10.5, font, MUTED);

  // 2. By field
  p = page();
  p.drawText("Pay by field", { x: M, y: H - 80, size: 20, font: bold, color: INK });
  y = text(p, `Median advertised pay per hour. A field appears only with at least ${MIN_N} roles that show pay.`, M, H - 104, 10, font, MUTED);
  y = table(p, y - 6, ["Field", "Roles", "Typical range", "Median", "Top 10%"], data.fields.slice(0, 18).map((f) => [f.category.name.en, String(f.stat.n), range(f.stat), usd(f.stat.median), usd(f.stat.top)]), [195, 60, 110, 70, 60]);

  // 3. By platform + thresholds
  p = page();
  p.drawText("Pay by platform", { x: M, y: H - 80, size: 20, font: bold, color: INK });
  y = table(p, H - 120, ["Platform", "Roles", "Typical range", "Median", "Top 10%"], data.platforms.map((pl) => [pl.name, String(pl.stat.n), range(pl.stat), usd(pl.stat.median), usd(pl.stat.top)]), [195, 60, 110, 70, 60]);
  p.drawText("How many roles pay at least...", { x: M, y: y - 24, size: 14, font: bold, color: INK });
  y = table(p, y - 52, ["Pay level", "Roles", "Share of roles"], data.levels.map((l) => [`${usd(l.level)} per hour or more`, String(l.count), `${Math.round(l.share * 100)}%`]), [230, 100, 100]);

  // 4. Method + checklist
  p = page();
  p.drawText("Method and a safety checklist", { x: M, y: H - 80, size: 20, font: bold, color: INK });
  y = text(p, "Method", M, H - 112, 13, bold);
  for (const line of [
    "Source: the pay shown on each open role listed on SOJI.",
    "Only roles with pay in US dollars per hour are included; roles without pay are left out.",
    "Roles sharing one application link count once.",
    "For each role we use the midpoint of its pay range. The typical range is the middle 50% of those midpoints (25th to 75th percentile).",
    `A field or platform is shown only with at least ${MIN_N} roles, and every row shows its sample size.`,
    `Calculated on ${date} from the roles open at that moment.`,
  ]) y = text(p, `- ${line}`, M, y, 10, font, MUTED);
  y -= 10;
  y = text(p, "Before you apply", M, y, 13, bold);
  for (const line of [
    "You should never pay a fee to be hired or to start a role.",
    "Check that the role is still open on the platform's own page, and that the link goes to the platform's own domain.",
    "Be careful with anyone asking for bank or identity details before any work is agreed.",
    "Read how an assessment or trial is paid before you start it.",
    "Pay and rules change: confirm the current terms on the platform.",
  ]) y = text(p, `- ${line}`, M, y, 10, font, MUTED);
  y -= 16;
  text(p, `Live data and the roles behind these numbers: ${SITE_URL}/pay-index  -  Weekly alerts: ${SITE_URL}`, M, y, 10.5, bold, ACCENT);

  doc.setTitle("SOJI Pay Index");
  doc.setAuthor("SOJI");
  return doc.save();
}
