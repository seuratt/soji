import { PageHeader } from "@/components/admin/page-header";
import { ArticleForm } from "../article-form";
import { createArticle } from "@/app/admin/actions";

export default function NewArticlePage() {
  return (
    <>
      <PageHeader title="New article" description="Write a new blog article." />
        <ArticleForm action={createArticle} submitLabel="Create article" />
    </>
  );
}
