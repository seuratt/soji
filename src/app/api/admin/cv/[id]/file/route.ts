import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Original upload, for the admin only. Always a download, never rendered in the browser. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  const row = await prisma.cvReview.findUnique({ where: { id }, select: { fileData: true, fileType: true } });
  if (!row?.fileData) return new NextResponse(null, { status: 404 });
  const ext = row.fileType === "docx" ? "docx" : "pdf";
  return new NextResponse(new Uint8Array(row.fileData), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="cv-${id}.${ext}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
