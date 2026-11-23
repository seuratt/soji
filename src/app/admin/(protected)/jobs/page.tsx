import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { JobsTable, type JobRow } from "./jobs-table";

export default async function AdminJobsPage() {
  const jobs = await prisma.job.findMany({
    include: { translations: true },
    orderBy: { createdAt: "desc" },
  });

  const rows: JobRow[] = jobs.map((job) => ({
    id: job.id,
    slug: job.slug,
    title: job.translations.find((t) => t.locale === "en")?.title ?? job.slug,
    company: job.company,
    active: job.active,
    featured: job.featured,
    expiresAt: job.expiresAt ? job.expiresAt.toISOString() : null,
    createdAt: job.createdAt.toISOString(),
    referralUrl: job.referralUrl,
    contractType: job.contractType,
  }));

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Manage the job listings shown on the site."
        actions={
          <Button asChild>
            <Link href="/admin/jobs/new">
              <Plus /> New job
            </Link>
          </Button>
        }
      />
      <JobsTable initialRows={rows} />
    </>
  );
}
