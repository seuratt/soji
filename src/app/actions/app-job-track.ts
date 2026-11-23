"use server";

import { appDb } from "@/lib/app/db";
import { appVisible } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { createApplication } from "./app-applications";

/**
 * State for the "track in SOJI" buttons on a public job page (APP-073). Called from the browser only when the hint cookie says
 * there is an app account, so cached job pages get no extra server work for everyone else.
 */
export type JobTrackState = { show: false } | { show: true; canEdit: boolean; status: string | null; appHref: string };

export async function jobTrackState(slug: string, locale: string): Promise<JobTrackState> {
  if (!(await appVisible())) return { show: false };
  const { account, ent } = await currentAccess();
  if (!account) return { show: false };
  const row = await appDb().proApplication.findFirst({ where: { accountId: account.id, jobSlug: slug }, select: { status: true } });
  return { show: true, canEdit: ent.can("applications", "edit"), status: row?.status ?? null, appHref: appPath(appLocale(locale), "/applications") };
}

export async function trackJob(slug: string, status: "SAVED" | "APPLIED") {
  if (!(await appVisible())) return { ok: false as const, error: "forbidden" as const };
  return createApplication({ jobSlug: slug, status, source: "SITE" });
}
