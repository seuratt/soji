import "server-only";
import { appDb } from "./db";
import { ondaCOn, SEEN_EVERY_MS } from "./onda-c";
import { getAppSettings } from "./settings";

/** Onda C on for this account (switch, preview list, or the local SOJI_DEV_ONDA override). */
export async function ondaCFor(account: { email?: string | null } | null): Promise<boolean> {
  return ondaCOn(await getAppSettings(), account);
}

/**
 * Retention funnel: the App was opened now. One conditional write at most once an hour per account (the WHERE does the
 * throttle, so concurrent requests cannot write twice). Never blocks the page: errors are swallowed.
 */
export async function touchLastSeen(accountId: string, now = new Date()): Promise<void> {
  await appDb().academyLearner
    .updateMany({
      where: { id: accountId, OR: [{ appLastSeenAt: null }, { appLastSeenAt: { lt: new Date(now.getTime() - SEEN_EVERY_MS) } }] },
      data: { appLastSeenAt: now },
    })
    .catch(() => undefined);
}
