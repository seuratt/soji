import { rulesSchema } from "@/lib/app/preparation";
import { appDb } from "@/lib/app/db";
import { PageHeader } from "@/components/admin/page-header";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { JobForm } from "../../job-form";
import {
  acknowledgeMatchFeedback,
  saveApplicationRules,
  setJobHumanVerified,
  updateJob,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = await prisma.job.findUnique({
    where: { id },
    include: { translations: true },
  });
  if (!job) notFound();

  const parsed = rulesSchema.safeParse(
    (job.meta as { applicationRules?: unknown })?.applicationRules,
  );
  const rules = parsed.success ? parsed.data : null;
  const reports = await appDb().matchFeedback.findMany({
    where: { jobRef: job.slug, issue: { not: null }, reviewedAt: null },
    orderBy: { updatedAt: "asc" },
  });
  const translations = Object.fromEntries(
    job.translations.map((t) => [
      t.locale,
      { title: t.title, summary: t.summary, description: t.description },
    ]),
  );

  const updateWithId = async (formData: FormData) => {
    "use server";
    await updateJob(id, formData);
  };

  const humanCheck = async () => {
    "use server";
    await setJobHumanVerified(id, true);
  };
  const humanClear = async () => {
    "use server";
    await setJobHumanVerified(id, false);
  };

  return (
    <>
      <PageHeader title="Edit job" description="Update this job listing." />
      {/* Spec 2026-11-18 §14: press only after opening the ad on the platform and reading it yourself. */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
        <span>
          Checked by a person:{" "}
          <b>
            {job.humanVerifiedAt
              ? job.humanVerifiedAt.toISOString().slice(0, 10)
              : "no"}
          </b>
          <span className="block text-xs text-muted-foreground">
            Press only after you opened the ad on the platform and read it. The
            job page shows the badge with this date.
          </span>
        </span>
        <form action={humanCheck}>
          <Button type="submit" size="sm" variant="outline">
            I checked it today
          </Button>
        </form>
        {job.humanVerifiedAt && (
          <form action={humanClear}>
            <Button type="submit" size="sm" variant="ghost">
              Remove
            </Button>
          </form>
        )}
      </div>
      {reports.length > 0 && (
        <section className="grid gap-2 border p-3">
          <h2>Reports awaiting review</h2>
          {reports.map((r) => (
            <form
              key={r.id}
              action={acknowledgeMatchFeedback.bind(
                null,
                r.id,
                r.updatedAt.toISOString(),
                id,
              )}
            >
              <p>
                {r.issue} · {r.updatedAt.toISOString().slice(0, 10)} ·{" "}
                {r.source}
              </p>
              <button className="underline">Mark reviewed</button>
            </form>
          ))}
        </section>
      )}
      <details className="my-4 rounded border p-3">
        <summary>Reviewed eligibility evidence</summary>
        <form
          className="grid gap-2"
          action={saveApplicationRules.bind(null, id)}
        >
          <input
            type="hidden"
            name="version"
            value={job.updatedAt.toISOString()}
          />
          <label>
            Original source{" "}
            <input
              className="block w-full border p-2"
              type="url"
              required
              name="source"
              defaultValue={rules?.source}
            />
          </label>
          <label>
            Date checked{" "}
            <input
              className="block border p-2"
              type="date"
              required
              name="checkedAt"
              defaultValue={rules?.checkedAt}
            />
          </label>
          <p>
            Enter country or language codes separated by commas. Leave unknown
            requirements blank.
          </p>
          {(
            [
              ["residence", "Eligible countries of residence"],
              ["excluded", "Excluded countries of residence"],
              ["languages", "Required languages"],
              ["signupCountries", "Countries with verified project sign-up"],
              ["payoutCountries", "Countries with verified project payments"],
            ] as const
          ).map(([field, label]) => (
            <label key={field}>
              {label}
              <input
                className="block w-full border p-2"
                name={field}
                defaultValue={rules?.[field]?.join(", ")}
              />
            </label>
          ))}
          <label>
            Work authorization (country code, or “none” if the source confirms
            no permit requirement)
            <input
              className="block w-full border p-2"
              name="authorization"
              defaultValue={
                rules?.authorization === null ? "none" : rules?.authorization
              }
            />
          </label>
          <label>
            Rate source
            <select
              className="block border p-2"
              name="rateOrigin"
              defaultValue={rules?.rateOrigin ?? ""}
            >
              <option value="">Unknown</option>
              <option value="listing">Listing</option>
              <option value="platform">Platform</option>
              <option value="estimate">Estimate</option>
            </select>
          </label>
          <button name="mode" value="save">
            Save reviewed evidence
          </button>
          {rules && (
            <button formNoValidate name="mode" value="clear">
              Remove reviewed evidence
            </button>
          )}
        </form>
      </details>
      <JobForm
        action={updateWithId}
        submitLabel="Save changes"
        defaultValues={{
          company: job.company,
          location: job.location,
          remote: job.remote,
          contractType: job.contractType,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          salaryCurrency: job.salaryCurrency,
          referralUrl: job.referralUrl,
          featured: job.featured,
          expiresAt: job.expiresAt,
          translations,
        }}
      />
    </>
  );
}
