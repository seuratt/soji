import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) redirect("/admin/login");

  const { id } = await params;
  const application = await prisma.jobApplication.findUnique({ where: { id } });
  if (!application) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(application.resumeData), {
    headers: {
      "Content-Type": application.resumeType || "application/pdf",
      "Content-Disposition": `inline; filename="${application.resumeName}"`,
    },
  });
}
