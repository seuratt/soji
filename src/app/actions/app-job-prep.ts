"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { jobPrepFor, jobPrepUsage, prepSourceVersions, requestJobPrep, runJobPrep, type JobPrepError } from "@/lib/app/job-prep/service";

/** "Prepare CV and message with AI" from the job panel (audit 2026-11-25 step 4). Runs right after the response (API worker). */
export async function prepareForJob(input: { jobRef: string; versionId?: string | null; note?: string | null; consent: boolean; kind?: "FULL" | "MESSAGE" }): Promise<{ ok: true; id: string } | { ok: false; error: JobPrepError | "signed_out" }> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.paid || ent.readOnly) return { ok: false, error: "quota" };
  if (!input.consent || typeof input.jobRef !== "string" || input.jobRef.length > 200) return { ok: false, error: "invalid" };
  const r = await requestJobPrep(account, ent, { jobRef: input.jobRef, versionId: input.versionId ?? null, note: input.note ?? null, kind: input.kind === "MESSAGE" ? "MESSAGE" : "FULL" }, new Date());
  if (!r.ok) return r;
  if (!r.existing) after(() => runJobPrep(r.id).catch(() => undefined));
  revalidatePath("/[locale]/app", "layout");
  return { ok: true, id: r.id };
}

/** Panel state for one role: the allowance and the preparation, if any. Polled while one is running. */
export async function jobPrepState(jobRef: string) {
  const { account, ent } = await currentAccess();
  if (!account || typeof jobRef !== "string" || jobRef.length > 200) return null;
  const [usage, prep, versions, settings] = await Promise.all([
    jobPrepUsage(account.id, ent, new Date()),
    jobPrepFor(account.id, jobRef),
    ent.paid ? prepSourceVersions(account.id) : [],
    getAppSettings(),
  ]);
  return { enabled: settings.jobPrepEnabled, paid: ent.paid && !ent.readOnly, usage, prep, versions };
}
