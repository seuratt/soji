"use server";

import { jobPrepState } from "./app-job-prep";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { loadJobDetail, loadJobPanel, type ClosedJob, type JobDetail } from "@/lib/app/job-detail";
import { appDb } from "@/lib/app/db";
import { WIZARD_V2_COPY } from "@/lib/app/copy-wizard-v2";
import { asExperience, equipmentAnswer, profileHints } from "@/lib/app/profile-wizard";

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
export type JobPanelData = {
  detail: JobDetail | null;
  closed: ClosedJob | null;
  missing: boolean;
  prep: Awaited<ReturnType<typeof jobPrepState>> | undefined;
  /** APP-544: what the posting asks that the person said in the wizard they don't have (equipment, years). Texts, every plan. */
  hints?: string[];
};

export async function jobPanelData(locale: string, slug: string, opts: { prep: boolean }): Promise<JobPanelData> {
  const { account, ent } = await currentAccess();
  if (!account || typeof slug !== "string" || slug.length > 200) return { detail: null, closed: null, missing: true, prep: undefined };
  const view = await loadJobPanel(slug, appLocale(locale), { early: ent.paid });
  const detail = "detail" in view ? view.detail : null;
  const [prep, profile] = await Promise.all([
    detail && opts.prep ? jobPrepState(slug) : Promise.resolve(undefined),
    detail ? appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { experience: true, equipment: true } }) : Promise.resolve(null),
  ]);
  const hints = detail && profile ? hintTexts(detail.description, profile, appLocale(locale)) : [];
  return { detail, closed: "closed" in view ? view.closed : null, missing: "missing" in view, prep, hints };
}

/**
 * Facts the compare dialog (APP-518) needs and the list rows do not carry: hours per week, for up to 3 roles, in ONE
 * server action (the rows already give pay, place, eligibility, score and reasons). Paid plans only (compare is a Pro
 * tool); unknown, closed or repeated slugs are left out.
 */
export type JobsCompareFacts = Record<string, { hoursPerWeek: string | null }>;

export async function jobsCompareFacts(locale: string, slugs: string[]): Promise<JobsCompareFacts> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.paid || !Array.isArray(slugs)) return {};
  const list = [...new Set(slugs.filter((s): s is string => typeof s === "string" && s.length > 0 && s.length <= 200))].slice(0, 3);
  const out: JobsCompareFacts = {};
  await Promise.all(
    list.map(async (slug) => {
      const d = await loadJobDetail(slug, appLocale(locale), { early: true });
      if (d) out[slug] = { hoursPerWeek: d.hoursPerWeek };
    }),
  );
  return out;
}

function hintTexts(description: string, p: { experience: string | null; equipment: unknown }, l: ReturnType<typeof appLocale>): string[] {
  const w = WIZARD_V2_COPY[l];
  const experience = asExperience(p.experience);
  return profileHints(description, { experience, equipment: equipmentAnswer(p.equipment) }).map((h) =>
    h.kind === "years" ? w.hints.years.replace("{asks}", String(h.asks)).replace("{have}", w.exp.options[h.have].toLowerCase()) : w.hints[h.kind],
  );
}
