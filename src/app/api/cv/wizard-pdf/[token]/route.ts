import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildCvPdf } from "@/lib/cv/pdf";
import { parseAnalysis } from "@/lib/cv/rebuild";
import { cleanPicks, wizardPdfInput } from "@/lib/cv/wizard-doc";
import { REBUILD } from "@/lib/cv/constants";
import type { CvFills } from "@/lib/cv/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The CV the customer built in the guided flow, as a PDF, from the moment they have paid: no waiting for the review.
 * `?v=merged` adds the parts of the reviewed CV they accepted; `?inline=1` opens it instead of downloading.
 */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[a-f0-9]{48}$/.test(token)) return new NextResponse(null, { status: 404 });
  const row = await prisma.cvReview.findUnique({ where: { token } });
  if (!row || !row.paidAt || row.refundedAt || row.status === "PURGED" || row.status === "FAILED") return new NextResponse(null, { status: 404 });
  if (row.deliveredAt && Date.now() - row.deliveredAt.getTime() > REBUILD.deliveryDays * 86_400_000) return new NextResponse(null, { status: 410 });
  const url = new URL(req.url);
  const version = url.searchParams.get("v") === "merged" ? "merged" : "mine";
  const reviewed = row.deliveredAt ? (parseAnalysis(row.aiResult)?.improvedCv ?? null) : null;
  const input = wizardPdfInput(row, reviewed, cleanPicks((row.fills as CvFills | null)?.wizardPicks), version);
  if (!input) return new NextResponse(null, { status: 404 });
  const bytes = await buildCvPdf(input.doc, input.contact, { mode: "final", country: row.country, template: input.template, order: input.order });
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${url.searchParams.get("inline") === "1" ? "inline" : "attachment"}; filename="cv-${version}.pdf"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
