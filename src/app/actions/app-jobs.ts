"use server";

import { jobPrepState } from "./app-job-prep";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { loadJobDetail, loadJobPanel, type ClosedJob, type JobDetail } from "@/lib/app/job-detail";

/** Job panel data for the signed-in person (any plan). Early-access roles only for paid plans, as in the list. */
export async function jobDetail(locale: string, slug: string): Promise<JobDetail | null> {
  const { account, ent } = await currentAccess();
  if (!account) return null;
  return loadJobDetail(slug, appLocale(locale), { early: ent.paid });
}

/**
 * Everything the v2 job panel needs on open, in ONE server action (APP-517 Lead review): server actions run one after the
 * other, so two calls (detail, then preparation state) doubled the wait. The preparation state is only read on paid plans
 * and only for an open role. `closed`: the role exists but is no longer open; `missing`: unknown slug (QA I5).
 */
export type JobPanelData = { detail: JobDetail | null; closed: ClosedJob | null; missing: boolean; prep: Awaited<ReturnType<typeof jobPrepState>> | undefined };

export async function jobPanelData(locale: string, slug: string, opts: { prep: boolean }): Promise<JobPanelData> {
  const { account, ent } = await currentAccess();
  if (!account || typeof slug !== "string" || slug.length > 200) return { detail: null, closed: null, missing: true, prep: undefined };
  const view = await loadJobPanel(slug, appLocale(locale), { early: ent.paid });
  const detail = "detail" in view ? view.detail : null;
  const prep = detail && opts.prep ? await jobPrepState(slug) : undefined;
  return { detail, closed: "closed" in view ? view.closed : null, missing: "missing" in view, prep };
}
