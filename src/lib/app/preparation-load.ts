import { appDb, appJobReader } from "./db";
import { getActiveJobs } from "@/lib/jobs";
import { checkPreparation } from "./preparation";

export async function preparationList(
  accountId: string,
  locale: string,
  early: boolean,
) {
  const [profile, jobs] = await Promise.all([
    appDb().proProfile.findUnique({ where: { accountId } }),
    getActiveJobs(locale, { early, source: appJobReader() }),
  ]);
  return jobs.map((j) => ({
    slug: j.slug,
    title: j.translation?.title ?? j.slug,
    company: j.company,
    area: j.categories[0] ?? null,
    location: j.location,
    url: /^https?:\/\//i.test(j.referralUrl) ? j.referralUrl : null,
    ...checkPreparation(j, profile),
  }));
}
