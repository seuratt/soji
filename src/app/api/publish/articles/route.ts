import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";
import { revalidatePublicSite } from "@/lib/revalidate";
import { notifyIndexNow } from "@/lib/indexnow";
import { ALL_LOCALES } from "@/i18n/config";

const translationSchema = z.object({
  title: z.string().trim().min(3).max(200),
  excerpt: z.string().trim().min(20).max(300),
  content: z.string().trim().min(200),
});

const articleSchema = z.object({
  slug: z.string().trim().min(3).max(120).optional(),
  coverImage: z.string().trim().url().nullable().optional(),
  publish: z.boolean().optional().default(false),
  // Every article must exist in every supported language (en, pt, es, fr, de, it).
  translations: z.object(
    Object.fromEntries(ALL_LOCALES.map((l) => [l, translationSchema])) as Record<
      (typeof ALL_LOCALES)[number],
      typeof translationSchema
    >,
  ),
});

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

  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  const baseSlug = data.slug ? slugify(data.slug) : slugify(data.translations.en.title);
  let slug = baseSlug;
  let attempt = 1;
  while (await prisma.article.findUnique({ where: { slug } })) {
    slug = `${baseSlug}-${attempt++}`;
  }

  const article = await prisma.article.create({
    data: {
      slug,
      coverImage: data.coverImage ?? null,
      published: data.publish,
      translations: {
        create: ALL_LOCALES.map((locale) => ({ locale, ...data.translations[locale] })),
      },
    },
  });

  revalidatePublicSite();
  void notifyIndexNow([`blog/${article.slug}`, "blog"]);

  return NextResponse.json({
    ok: true,
    id: article.id,
    slug: article.slug,
    status: article.published ? "published" : "draft",
  });
}

export async function GET(req: Request) {
  if (!isAuthorizedPublishRequest(req)) {
    return new NextResponse(null, { status: 404 });
  }
  const articles = await prisma.article.findMany({
    include: { translations: { select: { locale: true, title: true } } },
    orderBy: { publishedAt: "desc" },
  });
  return NextResponse.json({
    ok: true,
    count: articles.length,
    articles: articles.map((a) => ({
      id: a.id,
      slug: a.slug,
      published: a.published,
      title: a.translations.find((t) => t.locale === "en")?.title ?? a.slug,
      locales: a.translations.map((t) => t.locale).sort(),
    })),
  });
}
