import { PageHeader } from "@/components/admin/page-header";
import { JobForm } from "../job-form";
import { createJob } from "@/app/admin/actions";

export default function NewJobPage() {
  return (
    <>
      <PageHeader title="New job" description="Create a new job listing." />
        <JobForm action={createJob} submitLabel="Create job" />
    </>
  );
}
