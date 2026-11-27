import { accountYear } from "@/lib/app/periods";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { fmtPercent } from "@/lib/app/format";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { REPORT_COPY } from "@/lib/app/copy-report";
import { loadAnnualReport } from "@/lib/app/annual-report";
import { formatMoney, intlLocale } from "@/lib/app/money";

export const dynamic = "force-dynamic";

/** Characters Helvetica (WinAnsi) can print; anything else becomes "?" instead of breaking the PDF. */
const safe = (s: string) => s.replace(/ | /g, " ").replace(/[^\x20-\x7e -ÿ€’–—…]/g, "?");

/** Annual report as a one-page PDF (spec 2026-11-18 §5). */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string }> }) {
  await requireApp();
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("finance", "view")) return new Response(null, { status: 403 });
  const l = appLocale((await params).locale);
  const c = REPORT_COPY[l];
  const y = Number(new URL(req.url).searchParams.get("y"));
  const year = Number.isInteger(y) && y >= 2020 && y <= 2100 ? y : accountYear(account.timezone);
  const r = await loadAnnualReport(account, year);
  const m = (cents: number) => safe(formatMoney(cents, r.base, l));

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let yy = 790;
  const text = (s: string, x: number, size = 10, f = font, color = rgb(0.1, 0.1, 0.12)) => page.drawText(safe(s), { x, y: yy, size, font: f, color });
  const right = (s: string, x: number, size = 10, f = font) => page.drawText(safe(s), { x: x - f.widthOfTextAtSize(safe(s), size), y: yy, size, font: f });
  text(c.pdfTitle.replace("{year}", String(year)), 50, 16, bold);
  yy -= 18;
  text(c.pdfFor.replace("{name}", account.name || account.email).replace("{date}", new Date().toISOString().slice(0, 10)), 50, 9, font, rgb(0.4, 0.4, 0.45));
  yy -= 30;
  for (const [label, value] of [
    [c.paid, m(r.paidCents)],
    [c.pending, m(r.pendingCents)],
    [c.expenses, m(r.expensesCents)],
    [c.net, m(r.netCents)],
    [c.hours, String(Math.round(r.minutes / 6) / 10)],
    ...(r.asideCents != null ? [[c.aside.replace("{pct}", fmtPercent(r.asidePercent ?? 0, l)), m(r.asideCents)]] : []),
  ] as [string, string][]) {
    text(label, 50);
    right(value, 300, 10, bold);
    yy -= 16;
  }
  yy -= 14;
  text(c.byPlatform, 50, 12, bold);
  yy -= 18;
  for (const p of r.platforms.slice(0, 15)) {
    text(p.platform, 50);
    right(m(p.paidCents), 380);
    right(p.perHourCents == null ? "—" : `${m(p.perHourCents)}/h`, 545);
    yy -= 15;
  }
  yy -= 14;
  text(c.byMonth, 50, 12, bold);
  yy -= 18;
  const monthFmt = new Intl.DateTimeFormat(intlLocale(l), { month: "long", timeZone: "UTC" });
  for (const x of r.months) {
    text(monthFmt.format(new Date(`${x.month}-15T12:00:00Z`)), 50);
    right(x.paidCents ? m(x.paidCents) : "—", 380);
    yy -= 15;
  }
  yy -= 18;
  text(c.note.replace("{base}", r.base), 50, 8, font, rgb(0.4, 0.4, 0.45));
  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="soji-annual-report-${year}.pdf"`, "cache-control": "no-store" } });
}
