import { NextResponse } from "next/server";
import { buildPayIndexPdf } from "@/lib/payindex-pdf";
import { verifyPdfToken } from "@/lib/pdf-token";

export const dynamic = "force-dynamic";

/** The Pay Index PDF for someone who asked for it by email. The link expires after 30 days. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let ok = false;
  try {
    ok = verifyPdfToken(decodeURIComponent(token));
  } catch {
    ok = false;
  }
  if (!ok) return new NextResponse("This link has expired or is not valid.", { status: 410, headers: { "content-type": "text/plain; charset=utf-8" } });
  const bytes = await buildPayIndexPdf();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="soji-pay-index.pdf"',
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
