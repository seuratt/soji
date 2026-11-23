import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { ArticlesTable, type ArticleRow } from "./articles-table";

export default async function AdminBlogPage() {
  const articles = await prisma.article.findMany({
    include: { translations: true },
    orderBy: { publishedAt: "desc" },
  });

  const rows: ArticleRow[] = articles.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.translations.find((t) => t.locale === "en")?.title ?? a.slug,
    published: a.published,
    publishedAt: a.publishedAt.toISOString(),
  }));

  return (
    <>
      <PageHeader
        title="Blog"
        description="Manage the articles published on the blog."
        actions={
          <Button asChild>
            <Link href="/admin/blog/new">
              <Plus /> New article
            </Link>
          </Button>
        }
      />
      <ArticlesTable initialRows={rows} />
    </>
  );
}
