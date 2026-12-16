/**
 * Avi fase 6 · social, pure rules (docs/AVI_FASE6_SOCIAL.md). Pedro's poll 16/12: leagues visible on Hoje (still opt-in,
 * pseudonyms), a two-person streak with one friend (first name only, milestones without XP), and sharing a card with Avi,
 * a sentence and the person's own numbers (never company, role or name).
 */
export const FRIEND_MILESTONES = [7, 30, 100] as const;
/** The league invite on Hoje appears only for people with a habit: this many active days in the last 28 … */
export const LEAGUE_INVITE_MIN_DAYS = 6;
/** … and a first game day at least this many days ago ("2 semanas ativas"). */
export const LEAGUE_INVITE_MIN_AGE = 14;
/** "Agora não" on the league invite or the friend card hides it for this long. */
export const SOCIAL_SNOOZE_DAYS = 14;

const dayNum = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000);
const fromNum = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);

/**
 * The two-person streak: days in a row on which BOTH were active, counted back from yesterday (today counts once both
 * are done; today not done yet never breaks it), never before the day they paired. No freezes: it is a light, shared
 * thing, and leaving or a missed day just starts again.
 */
export function friendStreak(a: ReadonlySet<string>, b: ReadonlySet<string>, today: string, startDay: string): { days: number; todayA: boolean; todayB: boolean } {
  const todayA = a.has(today), todayB = b.has(today);
  const start = dayNum(startDay);
  let n = 0;
  for (let d = dayNum(today) - 1; d >= start; d--) {
    const k = fromNum(d);
    if (a.has(k) && b.has(k)) n++;
    else break;
  }
  return { days: n + (todayA && todayB ? 1 : 0), todayA, todayB };
}

/** The highest milestone reached and not yet celebrated (seen = last celebrated), or null. */
export function milestoneDue(days: number, seen: number): number | null {
  const hit = [...FRIEND_MILESTONES].reverse().find((m) => days >= m);
  return hit && hit > seen ? hit : null;
}

/** League invite on Hoje: not in a league, a few active days lately, and playing for at least two weeks. */
export function leagueInviteDue(i: { joined: boolean; activeDays: readonly string[]; firstDay: string | null; today: string }): boolean {
  if (i.joined || !i.firstDay) return false;
  const t = dayNum(i.today);
  if (t - dayNum(i.firstDay) < LEAGUE_INVITE_MIN_AGE) return false;
  return i.activeDays.filter((d) => t - dayNum(d) < 28 && t - dayNum(d) >= 0).length >= LEAGUE_INVITE_MIN_DAYS;
}

/** First name only (what the friend sees). Falls back to null (the copy then says "o teu amigo"). */
export function firstName(name: string | null | undefined): string | null {
  const f = (name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!f || /@/.test(f)) return null;
  return f.slice(0, 24);
}

export type ShareKind = "apply" | "lesson" | "friend";
export const SHARE_KINDS: readonly ShareKind[] = ["apply", "lesson", "friend"];
export const isShareKind = (v: unknown): v is ShareKind => typeof v === "string" && (SHARE_KINDS as readonly string[]).includes(v);

/** Friend codes: 10 characters, no look-alikes. */
export const FRIEND_CODE_RE = /^[A-HJ-NP-Z2-9]{10}$/;

export type InviteInfoWhy = "invalid" | "self" | "mine_paired" | "their_paired";
