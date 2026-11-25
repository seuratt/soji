"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { loadJobDetail, type JobDetail } from "@/lib/app/job-detail";

/** Job panel data for the signed-in person (any plan). Early-access roles only for paid plans, as in the list. */
export async function jobDetail(locale: string, slug: string): Promise<JobDetail | null> {
  const { account, ent } = await currentAccess();
  if (!account) return null;
  return loadJobDetail(slug, appLocale(locale), { early: ent.paid });
}
