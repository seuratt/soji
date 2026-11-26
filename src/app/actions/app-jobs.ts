"use server";

import { jobPrepState } from "./app-job-prep";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { loadJobDetail, type JobDetail } from "@/lib/app/job-detail";

/** Job panel data for the signed-in person (any plan). Early-access roles only for paid plans, as in the list. */
export async function jobDetail(locale: string, slug: string): Promise<JobDetail | null> {
  const { account, ent } = await currentAccess();
  if (!account) return null;
  return loadJobDetail(slug, appLocale(locale), { early: ent.paid });
}

/**
 * Everything the v2 job panel needs on open, in ONE server action (APP-517 Lead review): server actions run one after the
 * other, so two calls (detail, then preparation state) doubled the wait. The preparation state is only read on paid plans.
 */
export async function jobPanelData(locale: string, slug: string, opts: { prep: boolean }): Promise<{ detail: JobDetail | null; prep: Awaited<ReturnType<typeof jobPrepState>> | undefined }> {
  const [detail, prep] = await Promise.all([jobDetail(locale, slug), opts.prep ? jobPrepState(slug) : Promise.resolve(undefined)]);
  return { detail, prep };
}
