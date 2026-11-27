/**
 * SOJI Pro platforms panel (spec docs/ESPECIFICACAO_PRO_V2_2026-11-13.md §5–6). Pure: no database.
 * One row per platform: the ones the person added plus every company seen in applications, works, finance and hours.
 */
import { hourlyPlatform, realHourly, type HourlyPayment } from "./money";

export const PLATFORM_STAGES = ["APPLYING", "ASSESSMENT", "WAITLIST", "ACTIVE", "PAUSED", "ENDED"] as const;
export type PlatformStage = (typeof PLATFORM_STAGES)[number];
export const PAY_CADENCES = ["weekly", "biweekly", "monthly", "per_task"] as const;

export const platformKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Stage from what the app already knows: an active work → ACTIVE; a paused one → PAUSED; a test/interview/offer → ASSESSMENT;
 * an application sent → APPLYING; only ended works → ENDED; nothing → null (not started).
 */
export function autoStage(appStatuses: string[], workStatuses: string[]): PlatformStage | null {
  if (workStatuses.includes("ACTIVE") || appStatuses.includes("WORKING")) return "ACTIVE";
  if (workStatuses.includes("PAUSED")) return "PAUSED";
  if (appStatuses.some((s) => s === "TEST" || s === "INTERVIEW" || s === "OFFER")) return "ASSESSMENT";
  if (appStatuses.includes("APPLIED")) return "APPLYING";
  if (workStatuses.includes("ENDED")) return "ENDED";
  return null;
}

export type PanelInput = {
  platforms: { id: string; name: string; stage: string | null; rateCents: number | null; currency: string; payCadence: string | null; payDay: string | null; notes: string | null }[];
  applications: { company: string | null; status: string }[];
  works: { id: string; company: string | null; status: string }[];
  /** Income entries of the month, already in the account's base currency (cents). */
  income: { platform: string | null; workId: string | null; amountBaseCents: number | null; status: string; hours?: number | null }[];
  /** Hour sessions of the month. */
  sessions: { platform: string; minutes: number }[];
};

export type PanelRow = {
  key: string;
  id: string | null;
  name: string;
  stage: PlatformStage | null;
  stageManual: boolean;
  rateCents: number | null;
  currency: string;
  payCadence: string | null;
  payDay: string | null;
  notes: string | null;
  applications: number;
  activeWorks: number;
  /** Paid income this month (base currency, cents). */
  earnedCents: number;
  /** Pending income this month (base currency, cents). */
  pendingCents: number;
  minutes: number;
  /** Real income per hour this month (base currency, cents); null without hours. */
  perHourCents: number | null;
  /** APP-524: why `perHourCents` is null ("missing_fx" shows a tooltip). */
  perHourReason?: string | null;
};

const STAGE_ORDER: Record<string, number> = { ACTIVE: 0, ASSESSMENT: 1, APPLYING: 2, WAITLIST: 3, PAUSED: 4, ENDED: 5 };

export function buildPanel(input: PanelInput): PanelRow[] {
  const rows = new Map<string, PanelRow>();
  const row = (name: string) => {
    const key = platformKey(name);
    if (!key) return null;
    let r = rows.get(key);
    if (!r) {
      r = { key, id: null, name: name.trim(), stage: null, stageManual: false, rateCents: null, currency: "USD", payCadence: null, payDay: null, notes: null, applications: 0, activeWorks: 0, earnedCents: 0, pendingCents: 0, minutes: 0, perHourCents: null };
      rows.set(key, r);
    }
    return r;
  };
  for (const p of input.platforms) {
    const r = row(p.name)!;
    Object.assign(r, { id: p.id, name: p.name, rateCents: p.rateCents, currency: p.currency, payCadence: p.payCadence, payDay: p.payDay, notes: p.notes });
    if (p.stage && (PLATFORM_STAGES as readonly string[]).includes(p.stage)) Object.assign(r, { stage: p.stage, stageManual: true });
  }
  const appStatus = new Map<string, string[]>();
  for (const a of input.applications) {
    if (!a.company) continue;
    const r = row(a.company);
    if (!r) continue;
    r.applications++;
    appStatus.set(r.key, [...(appStatus.get(r.key) ?? []), a.status]);
  }
  const workStatus = new Map<string, string[]>();
  for (const w of input.works) {
    if (!w.company) continue;
    const r = row(w.company);
    if (!r) continue;
    if (w.status === "ACTIVE") r.activeWorks++;
    workStatus.set(r.key, [...(workStatus.get(r.key) ?? []), w.status]);
  }
  const payments: HourlyPayment[] = [];
  const workCompanyName = new Map(input.works.filter((w) => w.company).map((w) => [w.id, w.company!]));
  for (const e of input.income) {
    const name = hourlyPlatform(e, workCompanyName);
    const key = name ? platformKey(name) : null;
    if (!key) continue;
    const r = rows.get(key) ?? row(e.platform ?? key);
    if (!r) continue;
    if (e.status === "PENDING") r.pendingCents += e.amountBaseCents ?? 0;
    else r.earnedCents += e.amountBaseCents ?? 0;
    payments.push({ platform: r.name, status: e.status === "PENDING" ? "PENDING" : "PAID", baseCents: e.amountBaseCents, hours: e.hours ?? null });
  }
  for (const s of input.sessions) {
    const r = row(s.platform);
    if (r) r.minutes += s.minutes;
  }
  // APP-524: one €/h rule for every screen (paid ÷ logged hours, ≥ 30 min; entry hours only when no hours were logged).
  const hourly = realHourly({ payments, sessions: input.sessions.map((s) => ({ platform: rows.get(platformKey(s.platform))?.name ?? s.platform, minutes: s.minutes })) });
  for (const r of rows.values()) {
    if (!r.stageManual) r.stage = autoStage(appStatus.get(r.key) ?? [], workStatus.get(r.key) ?? []);
    r.perHourCents = hourly.get(r.key)?.perHourCents ?? null;
    r.perHourReason = hourly.get(r.key)?.reason ?? null;
  }
  return [...rows.values()].sort((a, b) => (STAGE_ORDER[a.stage ?? ""] ?? 9) - (STAGE_ORDER[b.stage ?? ""] ?? 9) || b.earnedCents - a.earnedCents || a.name.localeCompare(b.name));
}

/** "2h30", "2.5", "2,5", "150m", "1:45" → minutes; null when unreadable or out of range (0–24h). */
export function parseHours(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(",", ".");
  let m: number | null = null;
  let r: RegExpMatchArray | null;
  // APP-528 QA M7: minutes after ":" or "h" are 0–59 ("1:75" is not 2h15).
  if ((r = s.match(/^(\d{1,2}):([0-5]\d)$/))) m = Number(r[1]) * 60 + Number(r[2]);
  else if ((r = s.match(/^(\d{1,2})\s*h\s*([0-5]?\d)?\s*(m|min)?$/))) m = Number(r[1]) * 60 + Number(r[2] ?? 0);
  else if ((r = s.match(/^(\d{1,4})\s*(m|min)$/))) m = Number(r[1]);
  else if (/^\d{1,2}(\.\d+)?$/.test(s)) m = Math.round(Number(s) * 60);
  return m !== null && m > 0 && m <= 24 * 60 ? m : null;
}

/**
 * APP-528 QA I3: the identity of an hour session for imports. Same platform (platformKey), day and duration = the same
 * session (the model has no start time). Re-importing a sheet must not double the hours (it halves the real €/h).
 */
export const sessionDupKey = (s: { platform: string; date: string; minutes: number }) => `${platformKey(s.platform)}|${s.date}|${s.minutes}`;

/** Rows to import: drops repeats inside the file and rows already saved. `inFile` and `existing` count what was left out. */
export function dedupeSessions<R extends { platform: string; date: string; minutes: number }>(rows: R[], existing: Iterable<string>): { rows: R[]; inFile: number; existing: number } {
  const have = new Set(existing);
  const seen = new Set<string>();
  const out: R[] = [];
  let inFile = 0;
  let already = 0;
  for (const r of rows) {
    const k = sessionDupKey(r);
    if (seen.has(k)) inFile++;
    else if (have.has(k)) {
      already++;
      seen.add(k);
    } else {
      seen.add(k);
      out.push(r);
    }
  }
  return { rows: out, inFile, existing: already };
}
