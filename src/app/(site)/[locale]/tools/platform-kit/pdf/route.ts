import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { KIT_CHECKED, kitFor } from "@/lib/tools/kit";

export const dynamic = "force-static";

const safe = (s: string) => s.replace(/[  ]/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e -ÿ€–—…]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of safe(text).split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Printable platform entry kit (spec 2026-11-18 §12), EN/PT/ES. */
export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const k = kitFor(locale);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]);
  let y = 790;
  const W = 495;
  const line = (t: string, size = 10, f: PDFFont = font, gap = 4, color = rgb(0.1, 0.1, 0.12)) => {
    for (const l of wrap(t, f, size, W)) {
      if (y < 60) {
        page = pdf.addPage([595, 842]);
        y = 790;
      }
      page.drawText(l, { x: 50, y, size, font: f, color });
      y -= size + gap;
    }
  };
  line(k.title, 18, bold, 8);
  line(k.checked.replace("{date}", KIT_CHECKED), 9, font, 4, rgb(0.4, 0.4, 0.45));
  y -= 10;
  for (const p of k.platforms) {
    line(`${p.name} · ${p.site.replace("https://", "")}`, 14, bold, 8);
    for (const s of ["who", "apply", "docs", "pay"] as const) {
      line(k.sections[s], 10, bold, 4);
      for (const pt of p[s]) line(`• ${pt.text} (${k.sections.source}: ${pt.src.label})`, 9, font, 3);
      y -= 4;
    }
    line(k.sections.unknown, 10, bold, 4);
    for (const u of p.unknown) line(`• ${u}`, 9, font, 3, rgb(0.4, 0.4, 0.45));
    y -= 12;
  }
  line(k.everywhere.title, 12, bold, 6);
  for (const x of k.everywhere.items) line(`• ${x}`, 9, font, 3);
  y -= 10;
  line(k.disclosure, 8, font, 3, rgb(0.4, 0.4, 0.45));
  line("hiring.sojistudio.com", 8, font, 3, rgb(0.4, 0.4, 0.45));
  return new Response(Buffer.from(await pdf.save()), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="soji-platform-kit-${locale}.pdf"`, "cache-control": "public, max-age=86400" } });
}
