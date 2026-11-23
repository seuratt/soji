import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";

const STATUSES = ["NEW", "REVIEWED", "CONTACTED", "REJECTED", "HIRED"] as const;

export async function GET(req: Request) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const jobId = searchParams.get("jobId") ?? undefined;
  const jobSlug = searchParams.get("jobSlug") ?? undefined;
  const statusParam = searchParams.get("status") ?? undefined;
  const since = searchParams.get("since") ?? undefined;
  const cursor = searchParams.get("cursor") ?? undefined;
  const limitParam = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 50;

  if (statusParam && !STATUSES.includes(statusParam as (typeof STATUSES)[number])) {
    return NextResponse.json(
      { error: `Invalid status. Must be one of: ${STATUSES.join(", ")}` },
      { status: 400 },
    );
  }

  let sinceDate: Date | undefined;
  if (since) {
    sinceDate = new Date(since);
    if (Number.isNaN(sinceDate.getTime())) {
      return NextResponse.json({ error: "Invalid `since` date" }, { status: 400 });
    }
  }

  const applications = await prisma.jobApplication.findMany({
    where: {
      ...(jobId ? { jobId } : {}),
      ...(jobSlug ? { job: { slug: jobSlug } } : {}),
      ...(statusParam ? { status: statusParam as (typeof STATUSES)[number] } : {}),
      ...(sinceDate ? { createdAt: { gte: sinceDate } } : {}),
    },
    include: {
      job: {
        include: { translations: { where: { locale: "en" } } },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = applications.length > limit;
  const page = hasMore ? applications.slice(0, limit) : applications;

  return NextResponse.json({
    ok: true,
    count: page.length,
    nextCursor: hasMore ? page[page.length - 1].id : null,
    applications: page.map((app) => ({
      id: app.id,
      firstName: app.firstName,
      lastName: app.lastName,
      email: app.email,
      linkedin: app.linkedin,
      status: app.status,
      createdAt: app.createdAt.toISOString(),
      resume: {
        name: app.resumeName,
        type: app.resumeType,
        url: `/api/publish/applications/${app.id}/resume`,
      },
      job: {
        id: app.job.id,
        slug: app.job.slug,
        company: app.job.company,
        title: app.job.translations[0]?.title ?? app.job.slug,
      },
    })),
  });
}
