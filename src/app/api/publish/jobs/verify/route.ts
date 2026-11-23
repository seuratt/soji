import { mirrorAfterJobWrite } from "@/lib/jobs-mirror";
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";

const bodySchema = z
  .object({
    slugs: z.array(z.string().trim().min(1).max(200)).max(1000).optional().default([]),
    ids: z.array(z.string().trim().min(1).max(100)).max(1000).optional().default([]),
  })
  .refine((b) => b.slugs.length + b.ids.length > 0, { message: "Send at least one slug or id" });

/**
 * The daily check calls this with the roles it just confirmed are still open on their platform.
 * Only those get a fresh `verifiedAt`; roles it does not list simply age out of the "Verified" badge (48 h).
 */
export async function POST(req: Request) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", issues: parsed.error.flatten() }, { status: 400 });
  }
  const { slugs, ids } = parsed.data;

  const conditions: Prisma.Sql[] = [];
  if (slugs.length) conditions.push(Prisma.sql`slug IN (${Prisma.join(slugs)})`);
  if (ids.length) conditions.push(Prisma.sql`id IN (${Prisma.join(ids)})`);

  // Raw SQL on purpose: Prisma's @updatedAt would also bump Job.updatedAt (and the sitemap lastmod) on every check.
  const now = new Date();
  const updated = await prisma.$executeRaw`
    UPDATE Job SET verifiedAt = ${now} WHERE active = 1 AND (${Prisma.join(conditions, " OR ")})
  `;

  await mirrorAfterJobWrite({ OR: [{ id: { in: ids } }, { slug: { in: slugs } }] });
  return NextResponse.json({ ok: true, updated, verifiedAt: now.toISOString() });
}
