import { mirrorAfterJobWrite } from "@/lib/jobs-mirror";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";
import { revalidatePublicSite } from "@/lib/revalidate";
import { notifyIndexNow } from "@/lib/indexnow";
import { earlyPublicAt } from "@/lib/pro/early";
import { ALL_LOCALES } from "@/i18n/config";
import { jobFactsInputSchema, sojiFactsAfterWrite } from "@/lib/jobs/facts-api";
import type { Prisma } from "@prisma/client";

const translationSchema = z.object({
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().min(20).max(400),
  description: z.string().trim().min(100),
});

const jobSchema = z.object({
  slug: z.string().trim().min(3).max(120).optional(),
  company: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  remote: z.boolean().optional().default(true),
  contractType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "FREELANCE"]).default("CONTRACT"),
  salaryMin: z.number().int().positive().nullable().optional(),
  salaryMax: z.number().int().positive().nullable().optional(),
  salaryCurrency: z.string().trim().length(3).optional().default("USD"),
  referralUrl: z.string().trim().url().refine((u) => /^https?:\/\//i.test(u), "http(s) only"),
  featured: z.boolean().optional().default(false),
  expiresAt: z.string().datetime().nullable().optional(),
  publish: z.boolean().optional().default(false),
  /** SOJI Pro early access: new jobs stay Pro-only for the configured days (admin → SOJI App). false = public at once. */
  earlyAccess: z.boolean().optional().default(true),
  /** Optional key facts: hours per week as text ("10-20") and how often pay arrives. */
  meta: z
    .object({
      hoursPerWeek: z.string().trim().regex(/^\d{1,3}(-\d{1,3})?$/).optional(),
      payCadence: z.enum(["weekly", "biweekly", "monthly", "per_task"]).optional(),
    })
    .nullable()
    .optional(),
  /** APP-547 · optional structured facts (employment types, workplace, visa…). Absent = HOURLY, REMOTE + what the text says. */
  facts: jobFactsInputSchema,
  // Every job must exist in every supported language (en, pt, es, fr, de, it).
  translations: z.object(
    Object.fromEntries(ALL_LOCALES.map((l) => [l, translationSchema])) as Record<
      (typeof ALL_LOCALES)[number],
      typeof translationSchema
    >,
  ),
});

export async function GET(req: Request) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const activeOnly = searchParams.get("active") === "true";

  const jobs = await prisma.job.findMany({
    where: activeOnly ? { active: true } : undefined,
    include: { translations: { select: { locale: true, title: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    ok: true,
    count: jobs.length,
    jobs: jobs.map((job) => ({
      id: job.id,
      slug: job.slug,
      title: job.translations.find((t) => t.locale === "en")?.title ?? job.slug,
      locales: job.translations.map((t) => t.locale).sort(),
      company: job.company,
      active: job.active,
      location: job.location,
      remote: job.remote,
      expiresAt: job.expiresAt,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: job.salaryCurrency,
      referralUrl: job.referralUrl,
      verifiedAt: job.verifiedAt?.toISOString() ?? null,
    })),
  });
}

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

  const parsed = jobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  const baseSlug = data.slug ? slugify(data.slug) : slugify(`${data.company}-${data.translations.en.title}`);
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.job.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  const now = new Date();
  const publicAt = data.publish ? await earlyPublicAt(now, data.earlyAccess) : null;
  const job = await prisma.job.create({
    data: {
      slug,
      publicAt,
      company: data.company,
      location: data.location,
      remote: data.remote,
      contractType: data.contractType,
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      salaryCurrency: data.salaryCurrency,
      referralUrl: data.referralUrl,
      featured: data.featured,
      active: data.publish,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      meta: data.meta ?? undefined,
      facts: sojiFactsAfterWrite(
        { location: data.location, remote: data.remote, contractType: data.contractType, salaryMin: data.salaryMin ?? null, salaryMax: data.salaryMax ?? null, salaryCurrency: data.salaryCurrency },
        data.translations.en.description,
        data.facts,
      ) as unknown as Prisma.InputJsonValue,
      translations: {
        create: ALL_LOCALES.map((locale) => ({ locale, ...data.translations[locale] })),
      },
    },
  });

  await mirrorAfterJobWrite({ id: job.id });
  revalidatePublicSite();
  // An early-access job is pinged to search engines the day it goes public (cron/early-jobs), not now.
  if (job.active && !publicAt) void notifyIndexNow([`jobs/${job.slug}`, "jobs", "jobs/new"]);

  return NextResponse.json({
    ok: true,
    id: job.id,
    slug: job.slug,
    status: job.active ? "published" : "draft",
    publicAt: job.publicAt,
  });
}
