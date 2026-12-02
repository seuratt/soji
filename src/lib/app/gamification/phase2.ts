import { addDays, weekOf, type Day, type DayRow } from "./engine";

/**
 * APP-554 phase 2 (pure): anonymous leagues, anonymous comparison, the Monday summary and invite decisions.
 * Everything here is deterministic and tested; the service reads and writes the database.
 */

// ── Leagues ───────────────────────────────────────────────────────────────────────────────────────────────────────

export const LEAGUE_SIZE = 30;
export const LEAGUE_TIERS = 5;
/** Fewer competitors than this in a league: nobody moves up or down that week (too small to be fair). */
export const LEAGUE_MIN_TO_MOVE = 10;
/** Share of competitors that move up (top) and down (bottom) each week. */
export const LEAGUE_MOVE_SHARE = 0.2;
/**
 * League timing (F2-M3): each person's week is Monday–Sunday of their own days (their time zone). A league week closes on
 * Monday at 12:00 UTC, when Sunday has ended in every time zone (UTC−12 … UTC+14), so no day is lost or counted twice.
 * `leagueWeek(now)` is the Monday of the league week running at `now`.
 */
export const LEAGUE_CLOSE_UTC_HOUR = 12;
export const LEAGUE_ZONE = "Europe/Lisbon";
export const leagueWeek = (now: Date): Day => weekOf(new Date(now.getTime() - LEAGUE_CLOSE_UTC_HOUR * 3_600_000).toISOString().slice(0, 10));

const WORDS = ["Cometa", "Farol", "Bússola", "Nuvem", "Faísca", "Âncora", "Hélice", "Origami", "Papagaio", "Vela", "Aurora", "Pião", "Mapa", "Lanterna", "Ponte", "Brisa"];
const AVATARS = ["celebrar", "pensar", "lembrar", "acenar", "chama"] as const;
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * The generated pseudonym and mascot avatar of a member: from the account id, a salt (the week) and an attempt number,
 * never from the name or e-mail; a new week gives a new one. 16 words × 900 numbers; `attempt` > 0 after a collision.
 */
export function pseudonymFor(accountId: string, salt: string, attempt = 0): { pseudonym: string; avatar: (typeof AVATARS)[number] } {
  const h = hash(`${salt}:${attempt}:${accountId}`);
  return { pseudonym: `${WORDS[h % WORDS.length]} ${String(100 + ((h >>> 8) % 900))}`, avatar: AVATARS[(h >>> 20) % AVATARS.length]! };
}

/** A pseudonym unique inside one league (regenerated on collision). */
export function uniquePseudonym(accountId: string, salt: string, taken: ReadonlySet<string>) {
  for (let i = 0; i < 50; i++) {
    const p = pseudonymFor(accountId, salt, i);
    if (!taken.has(p.pseudonym)) return p;
  }
  return { pseudonym: `${WORDS[0]} ${hash(accountId).toString(36).slice(0, 5)}`, avatar: AVATARS[0] };
}

/**
 * Weekly placement (F2-I2/M2): membership is fixed at the week start. Everyone opted in is split by tier into
 * ceil(n / 30) leagues filled evenly (31 people → 16 + 15, 40 → 20 + 20), in a stable order (hash of id + week), with
 * deterministic league ids, so two runs of the job give exactly the same leagues.
 */
export function planLeagues(people: { accountId: string; tier: number }[], week: Day): { leagueId: string; tier: number; members: string[] }[] {
  const byTier = new Map<number, string[]>();
  for (const p of people) byTier.set(p.tier, [...(byTier.get(p.tier) ?? []), p.accountId]);
  const out: { leagueId: string; tier: number; members: string[] }[] = [];
  for (const [tier, ids] of [...byTier].sort((a, b) => a[0] - b[0])) {
    const sorted = [...ids].sort((a, b) => hash(`${week}:${a}`) - hash(`${week}:${b}`) || a.localeCompare(b));
    const n = Math.ceil(sorted.length / LEAGUE_SIZE);
    for (let i = 0; i < n; i++) out.push({ leagueId: `lg_${week}_${tier}_${i}`, tier, members: sorted.filter((_, k) => k % n === i) });
  }
  return out;
}

/**
 * League XP = the day's league XP (F2-I1): applications opened from the listing or linked to a job, follow-ups, interviews
 * and rejections under the phase-1 rules; never manual applications, views, saves or the chest. Each person's week is
 * Monday–Sunday of their own days.
 */
export function leagueXp(rows: readonly Pick<DayRow, "day" | "leagueXp">[], week: Day): number {
  const end = addDays(week, 6);
  return rows.filter((r) => r.day >= week && r.day <= end).reduce((s, r) => s + Math.max(0, r.leagueXp), 0);
}

export type Standing = { id: string; xp: number; paused: boolean; rank: number | null; outcome: "up" | "down" | "stay" | "paused" };

/**
 * Standings at the close of a week (size = members at the week start, including those who left mid-week with their XP
 * frozen when they left). Paused members keep their place (no rank, outcome "paused"). With at least 10 competitors the
 * top 20 % go up and the bottom 20 % go down. Ties share a rank and an outcome (F2-M4), the gentle way:
 * - a tie that reaches into the top 20 % goes up together (never with 0 XP);
 * - a tie goes down only when it lies wholly inside the bottom 20 %, and a tie at 0 XP never goes down.
 */
export function closeStandings(members: { id: string; xp: number; paused: boolean }[], tier: number): Standing[] {
  const competing = members.filter((m) => !m.paused).sort((a, b) => b.xp - a.xp || a.id.localeCompare(b.id));
  const n = competing.length;
  // F2R2-I2: size and the 10-person minimum come from the week-start membership (everyone placed, left/paused included).
  const size0 = members.length;
  const move = size0 >= LEAGUE_MIN_TO_MOVE ? Math.min(n, Math.max(1, Math.floor(size0 * LEAGUE_MOVE_SHARE))) : 0;
  const out: Standing[] = [];
  for (let s = 0; s < n; ) {
    let e = s;
    while (e + 1 < n && competing[e + 1]!.xp === competing[s]!.xp) e++;
    const xp = competing[s]!.xp;
    const size = e - s + 1;
    // F2R2-M1: a tie moves up only if the whole tie fits in the top slots and has XP; a tie that would overflow the slots
    // (e.g. a quiet league all on the same XP) keeps everyone in it where they are.
    const up = move > 0 && e < move && tier < LEAGUE_TIERS && xp > 0;
    const down = !up && move > 0 && s >= n - move && tier > 1 && !(xp === 0 && size > 1);
    for (let i = s; i <= e; i++) out.push({ ...competing[i]!, rank: s + 1, outcome: up ? "up" : down ? "down" : "stay" });
    s = e + 1;
  }
  for (const m of members) if (m.paused) out.push({ ...m, rank: null, outcome: "paused" });
  return out;
}
export const nextTier = (tier: number, outcome: Standing["outcome"]) => Math.max(1, Math.min(LEAGUE_TIERS, tier + (outcome === "up" ? 1 : outcome === "down" ? -1 : 0)));

/** Live order during the week (same rule, ties share a place, paused at the end without one). */
export function liveOrder<T extends { id: string; xp: number; paused: boolean }>(members: T[]): (T & { rank: number | null })[] {
  const sorted = members.filter((m) => !m.paused).sort((a, b) => b.xp - a.xp || a.id.localeCompare(b.id));
  const ranked = sorted.map((m, i) => ({ ...m, rank: sorted.findIndex((x) => x.xp === m.xp) + 1 || i + 1 }));
  return [...ranked, ...members.filter((m) => m.paused).map((m) => ({ ...m, rank: null }))];
}

// ── Anonymous comparison ──────────────────────────────────────────────────────────────────────────────────────────

/** Distinct people needed in a group (last 90 days) before anything is shown. */
export const PEER_K = 20;
export const PEER_DAYS = 90;
/** F2-I3: who counts — verified e-mail, account at least 14 days old, at least 3 applications in the 90 days. */
export const PEER_MIN_AGE_DAYS = 14;
export const PEER_MIN_APPS = 3;
/** A group that changed by fewer than 5 people keeps its previous published values (no difference attack). */
export const PEER_MIN_CHANGE = 5;

/**
 * Group (F2-I3): controlled values only — the ESCO profession, else the wizard area (`targetRoles[0]`), plus level and
 * kind of work ("any" when unknown). Free-text profession is never a group (it would let anyone pick a victim's group).
 */
export function peerGroupKey(p: { professionEsco?: string | null; seniority?: string | null; workTypeMain?: string | null; targetRoles?: unknown }): string | null {
  const esco = typeof p.professionEsco === "string" && /^[\w.-]{1,40}$/.test(p.professionEsco) ? `esco:${p.professionEsco}` : "";
  const role = Array.isArray(p.targetRoles) && typeof p.targetRoles[0] === "string" && /^[a-z0-9_-]{1,40}$/.test(p.targetRoles[0]) ? `role:${p.targetRoles[0]}` : "";
  const area = esco || role;
  if (!area) return null;
  return `${area}|${p.seniority || "any"}|${p.workTypeMain || "any"}`;
}

/** Interview rate as a band: lower bound of "1 in lo–hi applications"; 21 = "fewer than 1 in 20" (also with none). */
export const INTERVIEW_BANDS: [number, number][] = [[1, 2], [3, 4], [5, 7], [8, 10], [11, 14], [15, 20]];
export function interviewBand(apps: number, interviews: number): number {
  if (interviews <= 0 || apps <= 0) return 21;
  const ratio = apps / interviews;
  for (const [lo, hi] of INTERVIEW_BANDS) if (ratio < hi + 0.5) return lo;
  return 21;
}
export const bandRange = (lo: number): [number, number] | null => INTERVIEW_BANDS.find((b) => b[0] === lo) ?? null;

/**
 * Snapshot rows from per-person counts (already filtered: verified, 14+ days, 3+ applications). Only groups with at least
 * 20 people; applications per week rounded to the nearest 0.5 (stored × 10) and the interview rate as a band.
 */
export function aggregatePeers(people: { key: string; apps: number; interviews: number }[]): { groupKey: string; people: number; appsPerWeek10: number; interviewEvery: number }[] {
  const groups = new Map<string, { n: number; apps: number; interviews: number }>();
  for (const p of people) {
    if (p.apps < PEER_MIN_APPS) continue;
    const g = groups.get(p.key) ?? { n: 0, apps: 0, interviews: 0 };
    g.n++;
    g.apps += p.apps;
    g.interviews += p.interviews;
    groups.set(p.key, g);
  }
  const out = [];
  for (const [groupKey, g] of groups) {
    if (g.n < PEER_K) continue;
    const perWeek = g.apps / g.n / (PEER_DAYS / 7);
    out.push({ groupKey, people: g.n, appsPerWeek10: Math.round(perWeek * 2) * 5, interviewEvery: interviewBand(g.apps, g.interviews) });
  }
  return out;
}

/** Whether a new snapshot of a group replaces the published one (F2-I3): only with a change of 5 or more people. */
export const peerUpdateAllowed = (prevPeople: number | null, nextPeople: number) => prevPeople == null || Math.abs(nextPeople - prevPeople) >= PEER_MIN_CHANGE;

// ── Monday summary ────────────────────────────────────────────────────────────────────────────────────────────────

export type WeekSummary = { week: Day; done: number; goal: number; met: boolean; activeDays: number; xp: number; next: "keep" | "raise" | "start"; paused: boolean };

/** Last week in numbers (from the daily summary rows) and one next step. Never a judgement: "start" is "começa com 1". */
export function weekSummary(rows: readonly DayRow[], lastWeek: Day, goal: number, isActive: (r: DayRow) => boolean, pausedDays = 0): WeekSummary {
  const end = addDays(lastWeek, 6);
  const inWeek = rows.filter((r) => r.day >= lastWeek && r.day <= end);
  const done = inWeek.reduce((s, r) => s + r.quality, 0);
  const xp = inWeek.reduce((s, r) => s + r.qualityXp + Math.min(20, Math.max(0, r.lowXp)) + r.bonusXp, 0);
  const met = done >= goal;
  // F2-M7: a fully paused week gets its own kind line (no "começa com 1 candidatura").
  return { week: lastWeek, done, goal, met, activeDays: inWeek.filter(isActive).length, xp, next: met ? (done >= goal + 2 ? "raise" : "keep") : "start", paused: pausedDays >= 7 && !met };
}
/** The Monday card shows on the person's own Monday (their time zone). */
export const isMonday = (day: Day) => new Date(`${day}T12:00:00Z`).getUTCDay() === 1;

// ── Invites ───────────────────────────────────────────────────────────────────────────────────────────────────────

export const REFERRAL_DAYS = 7;
export const REFERRAL_MONTHLY_LIMIT = 3;
/** F2-I4: the invited account needs 3 active days within its first 14 days; still short after 30 days → not counted. */
export const REFERRAL_ACTIVE_DAYS = 3;
export const REFERRAL_ACTIVE_WINDOW_DAYS = 14;
export const REFERRAL_EXPIRE_DAYS = 30;

/** Distinct UTC days with activity in [start, start + window days]. */
export function activeDaysWithin(dates: Date[], start: Date, windowDays: number): number {
  const end = start.getTime() + windowDays * 86_400_000;
  return new Set(dates.filter((d) => d.getTime() >= start.getTime() && d.getTime() <= end).map((d) => d.toISOString().slice(0, 10))).size;
}

/** The invite code from the landing cookie or the form (format only; the server checks the rest). */
export const referralCookieCode = (v: unknown): string | null => (isReferralCode(v) ? v : null);

/**
 * Whether an invite earns Pro days when the new account completes its profile:
 * - never the same person: same IP hash or device hash as the one who invited (hashes only, no raw IP);
 * - at most 3 rewarded invites per calendar month for the one who invited;
 * - billing must be on and the invites switch on (checked by the caller).
 */
export function referralDecision(input: { inviterSignals: { ip: string[]; device: string[] }; invitee: { ipHash: string | null; deviceHash: string | null }; rewardedThisMonth: number }): { ok: true } | { ok: false; reason: "same_person" | "monthly_limit" } {
  const { ip, device } = input.inviterSignals;
  if ((input.invitee.ipHash && ip.includes(input.invitee.ipHash)) || (input.invitee.deviceHash && device.includes(input.invitee.deviceHash))) return { ok: false, reason: "same_person" };
  if (input.rewardedThisMonth >= REFERRAL_MONTHLY_LIMIT) return { ok: false, reason: "monthly_limit" };
  return { ok: true };
}

export function readSignals(v: unknown): { ip: string[]; device: string[] } {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string" && /^[a-f0-9]{64}$/.test(s)).slice(-10) : []);
  return { ip: list(o.ip), device: list(o.device) };
}
export function withSignal(sig: { ip: string[]; device: string[] }, ip: string | null, device: string | null) {
  const add = (l: string[], v: string | null) => (v && !l.includes(v) ? [...l, v].slice(-10) : l);
  return { ip: add(sig.ip, ip), device: add(sig.device, device) };
}
export const isReferralCode = (v: unknown): v is string => typeof v === "string" && /^[A-Z2-9]{8}$/.test(v);
