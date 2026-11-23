import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ArticleForm } from "../../article-form";
import { updateArticle } from "@/app/admin/actions";

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const article = await prisma.article.findUnique({
    where: { id },
    include: { translations: true },
  });
  if (!article) notFound();

  const translations = Object.fromEntries(
    article.translations.map((t) => [
      t.locale,
      { title: t.title, excerpt: t.excerpt, content: t.content },
    ]),
  );

  const updateWithId = async (formData: FormData) => {
    "use server";
    await updateArticle(id, formData);
  };

  return (
    <>
      <PageHeader title="Edit article" description="Update this blog article." />
        <ArticleForm
          action={updateWithId}
          submitLabel="Save changes"
          defaultValues={{
            published: article.published,
            translations,
          }}
        />
    </>
  );
}
