import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { id } = await params;
  const application = await prisma.jobApplication.findUnique({ where: { id } });
  if (!application) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(application.resumeData), {
    headers: {
      "Content-Type": application.resumeType || "application/pdf",
      "Content-Disposition": `inline; filename="${application.resumeName}"`,
    },
  });
}
