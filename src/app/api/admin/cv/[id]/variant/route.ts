import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { renderPdf, renderVariantPdf } from "@/lib/cv/rebuild";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The pending result as a PDF, for the admin reviewing it: the main CV, or with `job` the version worded for one role. Nothing is delivered. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  const row = await prisma.cvReview.findUnique({ where: { id }, omit: { fileData: true } });
  if (!row?.aiResult) return new NextResponse(null, { status: 404 });
  const job = new URL(req.url).searchParams.get("job");
  const source = { ...row, fills: { ...((row.fills ?? {}) as object), removeUnfilled: true } };
  const bytes = job ? await renderVariantPdf(source, job.slice(0, 160), "final") : await renderPdf(source, "final");
  if (!bytes) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="cv-${id.slice(0, 8)}${job ? "-role" : ""}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}
