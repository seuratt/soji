import { publicJobWhere } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { getPayIndex, usd } from "@/lib/pay-index";

/** Real, current numbers for the home and About pages. Nothing is hardcoded; a missing number is simply not shown. */
export async function getSiteStats() {
  const now = new Date();
  const [open, verifiedToday, subscribers, pay] = await Promise.all([
    prisma.job.count({ where: publicJobWhere(now) }),
    prisma.job.count({
      where: { ...publicJobWhere(now), verifiedAt: { gte: new Date(now.getTime() - 24 * 3_600_000) } },
    }),
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    getPayIndex("en"),
  ]);
  return {
    open,
    verifiedToday,
    // Shown only once it is a number worth showing.
    subscribers: subscribers >= 100 ? subscribers : null,
    median: pay.overall ? { value: usd(pay.overall.median), n: pay.overall.n } : null,
  };
}
