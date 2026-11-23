import { getAppSettings } from "@/lib/app/settings";

/**
 * SOJI Pro early access (decision 2026-11-12): a job the routine publishes stays inside SOJI Pro for `earlyDays` days, then
 * goes public. Returns the moment it goes public, or null when early access is off (0 days) or not wanted for this job.
 */
export async function earlyPublicAt(now = new Date(), wanted = true): Promise<Date | null> {
  if (!wanted) return null;
  const { earlyDays } = await getAppSettings();
  return earlyDays > 0 ? new Date(now.getTime() + earlyDays * 86_400_000) : null;
}

/** A draft created in the last week and published now counts as a new job (gets early access); an old job reopened does not. */
export const isFreshDraft = (job: { active: boolean; createdAt: Date }, now = new Date()) => !job.active && now.getTime() - job.createdAt.getTime() < 7 * 86_400_000;

const RELEASED_KEY = "pro_early_released_until";

/**
 * Runs with the 10-minute cron: jobs whose early access ended since the last run go public now, so the site cache is refreshed
 * and search engines are told (IndexNow) on the day they really appear.
 */
export async function releaseEarlyJobs(now = new Date()) {
  const { prisma } = await import("@/lib/prisma");
  // Early access switched off (0 days): jobs still waiting go public now, so nothing stays hidden.
  if ((await getAppSettings()).earlyDays === 0) await prisma.job.updateMany({ where: { publicAt: { gt: now } }, data: { publicAt: now } });
  const row = await prisma.appSetting.findUnique({ where: { key: RELEASED_KEY } });
  const since = row ? new Date(row.value) : new Date(now.getTime() - 3_600_000);
  const jobs = await prisma.job.findMany({
    where: { active: true, publicAt: { gt: Number.isNaN(since.getTime()) ? new Date(now.getTime() - 3_600_000) : since, lte: now } },
    select: { slug: true },
  });
  await prisma.appSetting.upsert({ where: { key: RELEASED_KEY }, update: { value: now.toISOString() }, create: { key: RELEASED_KEY, value: now.toISOString() } });
  if (jobs.length) {
    const [{ revalidatePublicSite }, { notifyIndexNow }] = await Promise.all([import("@/lib/revalidate"), import("@/lib/indexnow")]);
    revalidatePublicSite();
    await notifyIndexNow([...jobs.map((j) => `jobs/${j.slug}`), "jobs", "jobs/new"]).catch(() => {});
  }
  return { released: jobs.length };
}
