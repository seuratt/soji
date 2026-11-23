import { appDb, appJobReader } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { getEntitlement } from "./entitlements";
import type { Account } from "./account";

/**
 * Jobs bookmarked on the public site (SavedJob, keyed by the newsletter subscriber with the same e-mail) become "Saved"
 * applications on first sign-in with a paid plan (spec §7.4, APP-073). Idempotent: a job already on the board is skipped.
 * Returns how many rows were added.
 */
export async function importSavedJobs(account: Pick<Account, "id" | "email"> & Parameters<typeof getEntitlement>[0]): Promise<number> {
  if (!getEntitlement(account, new Date()).can("applications", "edit")) return 0;
  const sub = await prisma.newsletterSubscriber.findUnique({ where: { email: account.email }, select: { id: true } });
  if (!sub) return 0;
  const saved = await prisma.savedJob.findMany({ where: { subscriberId: sub.id }, select: { jobSlug: true } });
  if (!saved.length) return 0;
  const have = new Set(
    (await appDb().proApplication.findMany({ where: { accountId: account.id, jobSlug: { in: saved.map((s) => s.jobSlug) } }, select: { jobSlug: true } })).map((r) => r.jobSlug),
  );
  const jobs = await appJobReader().findMany({
    where: { slug: { in: saved.map((s) => s.jobSlug).filter((s) => !have.has(s)) } },
    select: { slug: true, company: true, translations: { where: { locale: "en" }, select: { title: true } } },
  });
  for (const j of jobs) {
    const row = await appDb().proApplication.create({
      data: { accountId: account.id, jobSlug: j.slug, title: j.translations[0]?.title ?? j.slug, company: j.company, status: "SAVED", source: "SITE" },
    });
    await appDb().proApplicationEvent.create({ data: { applicationId: row.id, from: null, to: "SAVED" } });
  }
  return jobs.length;
}
