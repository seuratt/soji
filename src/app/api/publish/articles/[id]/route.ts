import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthorizedPublishRequest } from "@/lib/publish-auth";
import { revalidatePublicSite } from "@/lib/revalidate";
import { notifyIndexNow } from "@/lib/indexnow";
import { ALL_LOCALES } from "@/i18n/config";

const translationUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  excerpt: z.string().trim().min(20).max(300).optional(),
  content: z.string().trim().min(200).optional(),
});

const updateSchema = z.object({
  published: z.boolean().optional(),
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
  if (!isAuthorizedPublishRequest(req)) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  const article = await prisma.article.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: { translations: true },
  });
  if (!article) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  return NextResponse.json({
    ok: true,
    id: article.id,
    slug: article.slug,
    published: article.published,
    translations: Object.fromEntries(
      article.translations.map((t) => [t.locale, { title: t.title, excerpt: t.excerpt, content: t.content }]),
    ),
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAuthorizedPublishRequest(req)) return new NextResponse(null, { status: 404 });
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", issues: parsed.error.flatten() }, { status: 400 });
  }
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const existing = await prisma.article.findFirst({ where: { OR: [{ id }, { slug: id }] } });
  if (!existing) return NextResponse.json({ error: "Article not found" }, { status: 404 });

  const { translations, published } = parsed.data;

  if (translations) {
    for (const [locale, data] of Object.entries(translations)) {
      if (!data || Object.keys(data).length === 0) continue;
      const found = await prisma.articleTranslation.findUnique({
        where: { articleId_locale: { articleId: existing.id, locale } },
      });
      if (found) {
        await prisma.articleTranslation.update({ where: { id: found.id }, data });
      } else if (data.title && data.excerpt && data.content) {
        await prisma.articleTranslation.create({
          data: { articleId: existing.id, locale, title: data.title, excerpt: data.excerpt, content: data.content },
        });
      } else {
        return NextResponse.json(
          { error: `Locale "${locale}" does not exist yet: title, excerpt and content are all required` },
          { status: 400 },
        );
      }
    }
  }

  const article = await prisma.article.update({
    where: { id: existing.id },
    data: published === undefined ? {} : { published },
  });

  revalidatePublicSite();
  void notifyIndexNow([`blog/${article.slug}`, "blog"]);
  return NextResponse.json({ ok: true, id: article.id, slug: article.slug, published: article.published });
}
