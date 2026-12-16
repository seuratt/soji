import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { appDb } from "@/lib/app/db";
import { dayIn, isActiveDay, addDays, type Day } from "@/lib/app/gamification/engine";
import { toRow } from "@/lib/app/gamification/service";
import { leagueView } from "@/lib/app/gamification/phase2-service";
import { firstName, friendStreak, FRIEND_CODE_RE, leagueInviteDue, milestoneDue, type InviteInfoWhy } from "./social";

/** Avi fase 6 · social, server side (docs/AVI_FASE6_SOCIAL.md). Every read is the person's own data plus, for the pair,
 * the friend's first name and whether their day is done: never their applications, jobs or numbers. */
type Acc = { id: string; timezone?: string | null };
const tzOf = (a: { timezone?: string | null }) => a.timezone || "Europe/Lisbon";
/** Look back this far for streak and league-invite days (the pair streak stops counting beyond it). */
const LOOKBACK = 120;

async function activeDays(accountId: string, from: Day): Promise<Set<string>> {
  const rows = await appDb().proGameDaily.findMany({ where: { accountId, day: { gte: from } } });
  return new Set(rows.map((r) => toRow(r as never)).filter((r) => isActiveDay(r)).map((r) => r.day));
}

export type FriendView =
  | { state: "none"; code: string | null }
  | { state: "paired"; name: string | null; days: number; todayMe: boolean; todayFriend: boolean; since: string; milestone: number | null };

export async function friendView(account: Acc, now = new Date()): Promise<FriendView> {
  const link = await appDb().appFriendLink.findUnique({ where: { accountId: account.id } });
  if (!link) {
    const inv = await appDb().appFriendInvite.findUnique({ where: { accountId: account.id }, select: { code: true } });
    return { state: "none", code: inv?.code ?? null };
  }
  const friend = await appDb().academyLearner.findUnique({ where: { id: link.friendId }, select: { name: true, timezone: true, deletedAt: true } });
  if (!friend || friend.deletedAt) {
    await appDb().appFriendLink.deleteMany({ where: { pairId: link.pairId } });
    return { state: "none", code: null };
  }
  const today = dayIn(tzOf(account), now);
  const from = addDays(today, -LOOKBACK) as Day;
  const start = link.startDay > from ? (link.startDay as Day) : from;
  const [mine, theirs] = await Promise.all([activeDays(account.id, start), activeDays(link.friendId, start)]);
  // Each person's own "today" in their own zone: the friend's done flag reads their day.
  const friendToday = dayIn(tzOf(friend), now);
  const s = friendStreak(mine, theirs.has(friendToday) ? new Set([...theirs, today]) : theirs, today, link.startDay);
  return { state: "paired", name: firstName(friend.name), days: s.days, todayMe: s.todayA, todayFriend: theirs.has(friendToday), since: link.startDay, milestone: milestoneDue(s.days, link.seenMilestone) };
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** "Convidar um amigo": the person's code (created once, kept until they pair). */
export async function ensureFriendCode(accountId: string): Promise<string> {
  const found = await appDb().appFriendInvite.findUnique({ where: { accountId } });
  if (found) return found.code;
  for (let i = 0; i < 5; i++) {
    const r = await appDb().appFriendInvite.createMany({ data: [{ accountId, code: newCode() }], skipDuplicates: true });
    if (r.count) return (await appDb().appFriendInvite.findUniqueOrThrow({ where: { accountId } })).code;
  }
  throw new Error("could not create a friend code");
}

export type InviteInfo = { ok: true; name: string | null } | { ok: false; why: InviteInfoWhy };

/** What the invite page shows before accepting (the inviter's first name only). */
export async function friendInviteInfo(account: Acc, code: string): Promise<InviteInfo> {
  if (!FRIEND_CODE_RE.test(code)) return { ok: false, why: "invalid" };
  const inv = await appDb().appFriendInvite.findUnique({ where: { code } });
  const owner = inv ? await appDb().academyLearner.findUnique({ where: { id: inv.accountId }, select: { name: true, deletedAt: true } }) : null;
  if (!inv || !owner || owner.deletedAt) return { ok: false, why: "invalid" };
  if (inv.accountId === account.id) return { ok: false, why: "self" };
  if (await appDb().appFriendLink.findUnique({ where: { accountId: account.id } })) return { ok: false, why: "mine_paired" };
  if (await appDb().appFriendLink.findUnique({ where: { accountId: inv.accountId } })) return { ok: false, why: "their_paired" };
  return { ok: true, name: firstName(owner.name) };
}

/** Accept: both rows in one transaction; the unique accountId makes a race lose cleanly. The code is used up. */
export async function acceptFriend(account: Acc, code: string, now = new Date()): Promise<InviteInfo> {
  const info = await friendInviteInfo(account, code);
  if (!info.ok) return info;
  const inv = await appDb().appFriendInvite.findUnique({ where: { code } });
  if (!inv) return { ok: false, why: "invalid" };
  const pairId = randomUUID().replace(/-/g, "");
  const startDay = dayIn(tzOf(account), now);
  try {
    await appDb().$transaction([
      appDb().appFriendLink.create({ data: { accountId: account.id, friendId: inv.accountId, pairId, startDay } }),
      appDb().appFriendLink.create({ data: { accountId: inv.accountId, friendId: account.id, pairId, startDay } }),
      appDb().appFriendInvite.deleteMany({ where: { accountId: { in: [inv.accountId, account.id] } } }),
    ]);
  } catch {
    return { ok: false, why: "their_paired" };
  }
  return info;
}

/** Leave: removes both rows (the friend sees "none" next time, no message is sent). */
export async function leaveFriend(accountId: string) {
  const link = await appDb().appFriendLink.findUnique({ where: { accountId }, select: { pairId: true } });
  if (link) await appDb().appFriendLink.deleteMany({ where: { pairId: link.pairId } });
}

export async function ackFriendMilestone(accountId: string, milestone: number) {
  await appDb().appFriendLink.updateMany({ where: { accountId, seenMilestone: { lt: milestone } }, data: { seenMilestone: milestone } });
}

export type LeagueCard =
  | { state: "in"; rank: number | null; size: number; xp: number; pending: boolean }
  | { state: "invite" }
  | { state: "none" };

/** The league card on Hoje: the person's place when in a league; Avi's invite once they have a habit; else nothing. */
export async function leagueCard(account: Acc, now = new Date()): Promise<LeagueCard> {
  const v = await leagueView(account.id, now);
  if (v.joined) return { state: "in", rank: v.meRank, size: v.members.length, xp: v.meXp, pending: v.pending };
  const today = dayIn(tzOf(account), now);
  const first = await appDb().proGameDaily.findFirst({ where: { accountId: account.id }, orderBy: { day: "asc" }, select: { day: true } });
  const days = await activeDays(account.id, addDays(today, -28) as Day);
  return leagueInviteDue({ joined: false, activeDays: [...days], firstDay: first?.day ?? null, today }) ? { state: "invite" } : { state: "none" };
}
