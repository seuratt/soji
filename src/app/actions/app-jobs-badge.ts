"use server";

import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { allJobsForAccount } from "@/lib/app/jobs-feed";
import { cachedFreshForYouCount, freshForYouCount } from "@/lib/app/for-you-badge";

/**
 * Side-nav badge on Vagas (APP-522 QA M3): loaded by the shell after paint, so no page waits for the scored job list.
 * Paid plans with scoring only; 0 otherwise. Cached per account and locale (stale-while-revalidate, 5 min).
 */
export async function getJobsNewCount(locale: string): Promise<number> {
  const { account, ent } = await currentAccess();
  if (!account || !ent.can("alerts", "view")) return 0;
  const l = appLocale(locale);
  return cachedFreshForYouCount(`${account.id}:${l}`, async () => freshForYouCount(await allJobsForAccount(account.id, l, { scored: true }), new Date())).catch(() => 0);
}
