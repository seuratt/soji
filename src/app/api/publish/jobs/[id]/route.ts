import { mirrorAfterJobWrite } from "@/lib/jobs-mirror";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";
import { revalidatePublicSite } from "@/lib/revalidate";
import { notifyIndexNow } from "@/lib/indexnow";
import { earlyPublicAt, isFreshDraft } from "@/lib/pro/early";
import { ALL_LOCALES } from "@/i18n/config";
import { jobFactsInputSchema, sojiFactsAfterWrite } from "@/lib/jobs/facts-api";

const translationUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  summary: z.string().trim().min(20).max(400).optional(),
  description: z.string().trim().min(100).optional(),
});

const updateSchema = z.object({
  active: z.boolean().optional(),
  /** Only when publishing a fresh draft: false = public at once instead of SOJI Pro early access. */
  earlyAccess: z.boolean().optional(),
  featured: z.boolean().optional(),
  location: z.string().trim().min(1).max(200).optional(),
  remote: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  salaryMin: z.number().int().positive().nullable().optional(),
  salaryMax: z.number().int().positive().nullable().optional(),
  salaryCurrency: z.string().trim().length(3).optional(),
  /** Optional key facts: hours per week as text ("10-20") and how often pay arrives. */
  meta: z
    .object({
      hoursPerWeek: z.string().trim().regex(/^\d{1,3}(-\d{1,3})?$/).optional(),
      payCadence: z.enum(["weekly", "biweekly", "monthly", "per_task"]).optional(),
    })
    .nullable()
    .optional(),
  /** APP-547 · optional structured facts; null clears the publisher's values, absent keeps them. */
  facts: jobFactsInputSchema,
  translations: z
    .object(
      Object.fromEntries(ALL_LOCALES.map((l) => [l, translationUpdateSchema.optional()])) as Record<
        (typeof ALL_LOCALES)[number],
        z.ZodOptional<typeof translationUpdateSchema>
      >,
    )
    .optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }

  const { id } = await params;

  const job = await prisma.job.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: { translations: true },
  });

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    id: job.id,
    slug: job.slug,
    company: job.company,
    active: job.active,
    featured: job.featured,
    location: job.location,
    remote: job.remote,
    expiresAt: job.expiresAt,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    referralUrl: job.referralUrl,
    verifiedAt: job.verifiedAt?.toISOString() ?? null,
    facts: job.facts ?? null,
    translations: Object.fromEntries(
      job.translations.map((t) => [t.locale, { title: t.title, summary: t.summary, description: t.description }]),
    ),
  });
}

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

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const existing = await prisma.job.findFirst({ where: { OR: [{ id }, { slug: id }] }, include: { translations: true } });
  if (!existing) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const { translations, expiresAt, meta, earlyAccess, facts: factsInput, ...jobFields } = parsed.data;
  // Publishing a fresh draft starts the SOJI Pro early-access window; reopening an old job does not.
  const now = new Date();
  const publicAt = jobFields.active === true && isFreshDraft(existing, now) && !existing.publicAt ? await earlyPublicAt(now, earlyAccess ?? true) : undefined;

  const update: Prisma.JobTranslationUpdateWithWhereUniqueWithoutJobInput[] = [];
  const create: Prisma.JobTranslationCreateWithoutJobInput[] = [];
  for (const [locale, data] of Object.entries(translations ?? {})) {
    if (!data || Object.keys(data).length === 0) continue;
    const previous = existing.translations.find((t) => t.locale === locale);
    if (previous) {
      update.push({ where: { id: previous.id }, data });
    } else if (data.title && data.summary && data.description) {
      create.push({ locale, title: data.title, summary: data.summary, description: data.description });
    } else {
      return NextResponse.json(
        { error: `Locale "${locale}" does not exist yet: title, summary and description are all required` },
        { status: 400 },
      );
    }
  }

  // APP-547 · facts follow the job: recomputed from the merged fields, the English description and the publisher's values.
  const enDescription = translations?.en?.description ?? existing.translations.find((t) => t.locale === "en")?.description ?? "";
  const facts = sojiFactsAfterWrite(
    {
      location: jobFields.location ?? existing.location,
      remote: jobFields.remote ?? existing.remote,
      contractType: existing.contractType,
      salaryMin: jobFields.salaryMin !== undefined ? jobFields.salaryMin : existing.salaryMin,
      salaryMax: jobFields.salaryMax !== undefined ? jobFields.salaryMax : existing.salaryMax,
      salaryCurrency: jobFields.salaryCurrency ?? existing.salaryCurrency,
      facts: existing.facts,
    },
    enDescription,
    factsInput,
  );

  const job = await prisma.job.update({
    where: { id: existing.id },
    data: {
      ...jobFields,
      facts: facts as unknown as Prisma.InputJsonValue,
      ...(publicAt !== undefined && { publicAt }),
      ...(meta !== undefined && { meta: meta === null ? Prisma.DbNull : meta }),
      ...(expiresAt !== undefined && { expiresAt: expiresAt ? new Date(expiresAt) : null }),
      ...(translations && { translations: { update, create } }),
    },
  });

  await mirrorAfterJobWrite({ id: job.id });
  revalidatePublicSite();
  if (!job.publicAt || job.publicAt <= now) void notifyIndexNow([`jobs/${job.slug}`, "jobs", "jobs/new"]);

  return NextResponse.json({
    ok: true,
    id: job.id,
    slug: job.slug,
    active: job.active,
    featured: job.featured,
    location: job.location,
    remote: job.remote,
    expiresAt: job.expiresAt,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    publicAt: job.publicAt,
  });
}
