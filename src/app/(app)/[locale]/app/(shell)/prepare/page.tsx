import { redirect } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { entryJobRef } from "@/lib/app/preparation";
import { toSearchParams, withQuery, type SearchInput } from "@/lib/app/v2-redirects";
import { applyAppWizardPath } from "@/lib/app/apply-app-entry";

/**
 * Audit 2026-11-25 C7: "Prepare an application" lives in the job panel now (eligibility, the role, AI preparation). Old links
 * (sign-up from a public job, e-mail confirmation, start of the free week) land on that role in Jobs, keeping their other
 * parameters (APP-515). An invalid `job` is dropped.
 */
export default async function PreparePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const { account } = await currentAccess();
  const search = toSearchParams(await searchParams);
  const slug = entryJobRef(search.get("job") ?? undefined) ?? entryJobRef(account?.entryJobSlug) ?? null;
  // Apply through the App (switch apply_via_app, plan phase 2): a new account from that modal answers the setup wizard first;
  // the wizard then ends on this job's panel.
  const wizard = applyAppWizardPath(account, slug);
  if (wizard) redirect(appPath(l, wizard));
  redirect(withQuery(appPath(l, "/jobs"), search, slug ? { job: slug } : {}, ["job"]));
}
