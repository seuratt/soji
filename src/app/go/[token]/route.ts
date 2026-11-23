import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

async function resolve(token: string) {
  return prisma.jobApplication.findUnique({
    where: { token },
    select: { id: true, clickedAt: true, job: { select: { referralUrl: true } } },
  });
}

// Tracked redirect to the partner platform (the referral link itself is never altered).
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const app = await resolve(token);
  if (!app) return NextResponse.redirect(`${SITE_URL}/jobs`, 302);
  if (!app.clickedAt) {
    await prisma.jobApplication.update({ where: { id: app.id }, data: { clickedAt: new Date() } });
  }
  return NextResponse.redirect(app.job.referralUrl, 302);
}

// Link scanners often issue HEAD: redirect without recording a click.
export async function HEAD(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const app = await resolve(token);
  return NextResponse.redirect(app ? app.job.referralUrl : `${SITE_URL}/jobs`, 302);
}
