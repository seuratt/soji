import { addDays, dayIn, weekOf, type Day, type DayRow } from "./engine";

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
 * One reference week for everybody in a league (they compete in the same week): Monday 00:00 Europe/Lisbon, SOJI's home
 * zone and where most accounts are. Each person's XP still comes from their own days (their time zone); the boundary
 * only decides which league week a day belongs to.
 */
export const LEAGUE_ZONE = "Europe/Lisbon";
export const leagueWeek = (now: Date): Day => weekOf(dayIn(LEAGUE_ZONE, now));

const WORDS = ["Cometa", "Farol", "Bússola", "Nuvem", "Faísca", "Âncora", "Hélice", "Origami", "Papagaio", "Vela", "Aurora", "Pião", "Mapa", "Lanterna", "Ponte", "Brisa"];
const AVATARS = ["celebrar", "pensar", "lembrar", "acenar", "chama"] as const;
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * The generated pseudonym and mascot avatar of a member: from the account id and a salt (the week), never from the name
 * or e-mail, so nobody can be recognised; a new week gives a new pseudonym (no tracking across weeks).
 */
export function pseudonymFor(accountId: string, salt: string): { pseudonym: string; avatar: (typeof AVATARS)[number] } {
  const h = hash(`${salt}:${accountId}`);
  return { pseudonym: `${WORDS[h % WORDS.length]} ${String(10 + ((h >>> 8) % 90))}`, avatar: AVATARS[(h >>> 16) % AVATARS.length]! };
}

/** League XP = quality XP only (applications, follow-ups, interviews, rejections), never views, saves or the chest. */
export function leagueXp(rows: readonly Pick<DayRow, "day" | "qualityXp">[], week: Day): number {
  const end = addDays(week, 6);
  return rows.filter((r) => r.day >= week && r.day <= end).reduce((s, r) => s + Math.max(0, r.qualityXp), 0);
}

export type Standing = { id: string; xp: number; paused: boolean; rank: number | null; outcome: "up" | "down" | "stay" | "paused" };

/**
 * Standings at the close of a week: paused members keep their place (no rank, outcome "paused", same tier); the rest are
 * ranked by quality XP (ties by id, stable). With at least 10 competitors the top 20 % go up and the bottom 20 % go
 * down (never above tier 5 or below tier 1; nobody goes down with XP above 0 when the league has fewer than 10).
 */
export function closeStandings(members: { id: string; xp: number; paused: boolean }[], tier: number): Standing[] {
  const competing = members.filter((m) => !m.paused).sort((a, b) => b.xp - a.xp || a.id.localeCompare(b.id));
  const n = competing.length;
  const move = n >= LEAGUE_MIN_TO_MOVE ? Math.max(1, Math.floor(n * LEAGUE_MOVE_SHARE)) : 0;
  const out: Standing[] = competing.map((m, i) => ({
    ...m,
    rank: i + 1,
    outcome: move && i < move && tier < LEAGUE_TIERS && m.xp > 0 ? "up" : move && i >= n - move && tier > 1 ? "down" : "stay",
  }));
  for (const m of members) if (m.paused) out.push({ ...m, rank: null, outcome: "paused" });
  return out;
}
export const nextTier = (tier: number, outcome: Standing["outcome"]) => Math.max(1, Math.min(LEAGUE_TIERS, tier + (outcome === "up" ? 1 : outcome === "down" ? -1 : 0)));

/** Live order during the week (same rule, no outcome). */
export function liveOrder<T extends { id: string; xp: number; paused: boolean }>(members: T[]): (T & { rank: number | null })[] {
  const ranked = members.filter((m) => !m.paused).sort((a, b) => b.xp - a.xp || a.id.localeCompare(b.id)).map((m, i) => ({ ...m, rank: i + 1 }));
  return [...ranked, ...members.filter((m) => m.paused).map((m) => ({ ...m, rank: null }))];
}

// ── Anonymous comparison ──────────────────────────────────────────────────────────────────────────────────────────

/** Distinct people needed in a group (last 90 days) before anything is shown. */
export const PEER_K = 20;
export const PEER_DAYS = 90;

/**
 * Group: profession/area + level + kind of work. The area is the ESCO profession, else the profession text, else the
 * first role area the person looks for (wizard `targetRoles`). Unknown level/kind become "any". No area → no group.
 */
export function peerGroupKey(p: { professionEsco?: string | null; profession?: string | null; seniority?: string | null; workTypeMain?: string | null; targetRoles?: unknown }): string | null {
  const role = Array.isArray(p.targetRoles) && typeof p.targetRoles[0] === "string" ? `role:${p.targetRoles[0]}` : "";
  const area = (p.professionEsco || p.profession || role).trim().toLowerCase().replace(/\s+/g, " ").slice(0, 120);
  if (!area) return null;
  return `${area}|${p.seniority || "any"}|${p.workTypeMain || "any"}`;
}

/**
 * Snapshot rows from per-person counts (applications and interviews in the last 90 days). Only groups with at least 20
 * distinct people who applied at least once are returned; nothing per person leaves this function.
 */
export function aggregatePeers(people: { key: string; apps: number; interviews: number }[]): { groupKey: string; people: number; appsPerWeek10: number; interviewEvery: number | null }[] {
  const groups = new Map<string, { n: number; apps: number; interviews: number }>();
  for (const p of people) {
    if (p.apps <= 0) continue;
    const g = groups.get(p.key) ?? { n: 0, apps: 0, interviews: 0 };
    g.n++;
    g.apps += p.apps;
    g.interviews += p.interviews;
    groups.set(p.key, g);
  }
  const out = [];
  for (const [groupKey, g] of groups) {
    if (g.n < PEER_K) continue;
    out.push({ groupKey, people: g.n, appsPerWeek10: Math.round((g.apps / g.n / (PEER_DAYS / 7)) * 10), interviewEvery: g.interviews > 0 ? Math.max(1, Math.round(g.apps / g.interviews)) : null });
  }
  return out;
}

// ── Monday summary ────────────────────────────────────────────────────────────────────────────────────────────────

export type WeekSummary = { week: Day; done: number; goal: number; met: boolean; activeDays: number; xp: number; next: "keep" | "raise" | "start" };

/** Last week in numbers (from the daily summary rows) and one next step. Never a judgement: "start" is "começa com 1". */
export function weekSummary(rows: readonly DayRow[], lastWeek: Day, goal: number, isActive: (r: DayRow) => boolean): WeekSummary {
  const end = addDays(lastWeek, 6);
  const inWeek = rows.filter((r) => r.day >= lastWeek && r.day <= end);
  const done = inWeek.reduce((s, r) => s + r.quality, 0);
  const xp = inWeek.reduce((s, r) => s + r.qualityXp + Math.min(20, Math.max(0, r.lowXp)) + r.bonusXp, 0);
  const met = done >= goal;
  return { week: lastWeek, done, goal, met, activeDays: inWeek.filter(isActive).length, xp, next: met ? (done >= goal + 2 ? "raise" : "keep") : "start" };
}
/** The Monday card shows on the person's own Monday (their time zone). */
export const isMonday = (day: Day) => new Date(`${day}T12:00:00Z`).getUTCDay() === 1;

// ── Invites ───────────────────────────────────────────────────────────────────────────────────────────────────────

export const REFERRAL_DAYS = 7;
export const REFERRAL_MONTHLY_LIMIT = 3;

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
