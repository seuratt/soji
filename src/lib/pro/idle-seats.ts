import { appDb, usingAppPostgres } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { ADMIN_BF } from "./merge-pending";

/**
 * D2 mitigation (APP-555, LANCAMENTO §2.3): a seat added by the admin merge whose person never signs in to the App within 30 days
 * after the launch is released (forfeitedAt). The seat number stays taken, so it is never handed out again.
 *
 * Off by default. Runs only with both settings set by an admin:
 *   founder_idle_release_enabled = "true"
 *   founder_launch_at            = ISO date of the launch e-mail (the 30 days start there)
 * "Opened the e-mail" is not tracked for transactional mail, so activity = an App account with that e-mail (or linked to the row)
 * created or seen after the launch.
 */
export const IDLE_SWITCH_KEY = "founder_idle_release_enabled";
export const LAUNCH_AT_KEY = "founder_launch_at";
export const IDLE_DAYS = 30;
const DAY_MS = 86_400_000;

export async function idleReleaseConfig(): Promise<{ on: boolean; launchAt: Date | null }> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: [IDLE_SWITCH_KEY, LAUNCH_AT_KEY] } } }).catch(() => []);
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const at = get(LAUNCH_AT_KEY) ? new Date(get(LAUNCH_AT_KEY)!) : null;
  return { on: get(IDLE_SWITCH_KEY) === "true", launchAt: at && !Number.isNaN(at.getTime()) ? at : null };
}

/** Pure: an account counts as active when it was created or seen in the App after the launch. */
export const activeSince = (acc: { createdAt: Date; lastSeenAt: Date | null } | null | undefined, launchAt: Date) =>
  !!acc && (acc.createdAt.getTime() >= launchAt.getTime() || (!!acc.lastSeenAt && acc.lastSeenAt.getTime() >= launchAt.getTime()));

/** Releases idle admin-merged seats. Returns how many were released (0 while the switch is off or before day 30). */
export async function releaseIdleAdminSeats(now = new Date(), config?: { on: boolean; launchAt: Date | null }): Promise<{ released: number; checked: number } | null> {
  const { on, launchAt } = config ?? (await idleReleaseConfig());
  if (!on || !launchAt || now.getTime() < launchAt.getTime() + IDLE_DAYS * DAY_MS) return null;
  const rows = await appDb().proWaitlist.findMany({
    where: { confirmedBy: ADMIN_BF, forfeitedAt: null, convertedAt: null, wave: { not: null } },
    select: { id: true, email: true, accountId: true },
    take: 1000,
  });
  if (!rows.length) return { released: 0, checked: 0 };
  const where = { OR: [{ id: { in: rows.flatMap((r) => (r.accountId ? [r.accountId] : [])) } }, { email: { in: rows.map((r) => r.email) } }] };
  // APP-540 rehearsal: on Supabase (production since 25/11) sign-ins are AppAuthSession rows (createdAt = signed in); the
  // MySQL AcademySession relation does not exist there. Same meaning: the account was used after the launch.
  const accounts: { id: string; email: string; createdAt: Date; sessions: { lastSeenAt: Date }[] }[] = usingAppPostgres()
    ? (
        await (appDb() as unknown as { academyLearner: { findMany: (a: unknown) => Promise<{ id: string; email: string; createdAt: Date; appAuthSessions: { createdAt: Date }[] }[]> } }).academyLearner.findMany({
          where,
          select: { id: true, email: true, createdAt: true, appAuthSessions: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 1 } },
        })
      ).map((a) => ({ id: a.id, email: a.email, createdAt: a.createdAt, sessions: a.appAuthSessions.map((s) => ({ lastSeenAt: s.createdAt })) }))
    : await appDb().academyLearner.findMany({ where, select: { id: true, email: true, createdAt: true, sessions: { select: { lastSeenAt: true }, orderBy: { lastSeenAt: "desc" }, take: 1 } } });
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const byEmail = new Map(accounts.map((a) => [a.email.toLowerCase(), a]));
  let released = 0;
  for (const r of rows) {
    const acc = (r.accountId ? byId.get(r.accountId) : undefined) ?? byEmail.get(r.email.toLowerCase());
    if (activeSince(acc ? { createdAt: acc.createdAt, lastSeenAt: acc.sessions[0]?.lastSeenAt ?? null } : null, launchAt)) continue;
    const done = await appDb().proWaitlist.updateMany({ where: { id: r.id, forfeitedAt: null, convertedAt: null }, data: { forfeitedAt: now } });
    released += done.count;
  }
  return { released, checked: rows.length };
}
