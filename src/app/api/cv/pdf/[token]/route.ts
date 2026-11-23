import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { renderPdf, renderVariantPdf } from "@/lib/cv/rebuild";
import { PDF_TEMPLATES, type PdfTemplate } from "@/lib/cv/pdf";
import { REBUILD } from "@/lib/cv/constants";
import { customerSeesDelivery } from "@/lib/cv/extra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The rebuilt CV as a PDF. Built on request from the stored analysis and the person's answers, so "Update my PDF" needs no storage. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[a-f0-9]{48}$/.test(token)) return new NextResponse(null, { status: 404 });
  const row = await prisma.cvReview.findUnique({ where: { token } });
  if (!row || !customerSeesDelivery(row) || !row.deliveredAt) return new NextResponse(null, { status: 404 });
  if (Date.now() - row.deliveredAt.getTime() > REBUILD.deliveryDays * 86_400_000) return new NextResponse(null, { status: 410 });

  const mode = new URL(req.url).searchParams.get("mode") === "draft" ? "draft" : "final";
  const asked = new URL(req.url).searchParams.get("template") ?? "";
  const template = (PDF_TEMPLATES as string[]).includes(asked) ? (asked as PdfTemplate) : undefined;
  // `job`: the CV worded for one of the roles in the Market Match pack.
  const job = new URL(req.url).searchParams.get("job");
  const bytes = job ? await renderVariantPdf(row, job.slice(0, 160), mode, template) : await renderPdf(row, mode, template);
  if (!bytes) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${new URL(req.url).searchParams.get("inline") === "1" ? "inline" : "attachment"}; filename="cv-${job ? "for-role" : "rebuild"}-${mode}.pdf"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
