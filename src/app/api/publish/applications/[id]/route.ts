import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";

const STATUSES = ["NEW", "REVIEWED", "CONTACTED", "REJECTED", "HIRED"] as const;

const updateSchema = z.object({
  status: z.enum(STATUSES),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await prisma.jobApplication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const application = await prisma.jobApplication.update({
    where: { id },
    data: { status: parsed.data.status },
  });

  return NextResponse.json({ ok: true, id: application.id, status: application.status });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { id } = await params;

  const existing = await prisma.jobApplication.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.jobApplication.delete({ where: { id } });

  return NextResponse.json({ ok: true, id });
}
