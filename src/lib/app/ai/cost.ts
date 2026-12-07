import type { AiProvider } from "@/lib/app/job-prep/core";
import { appDb } from "@/lib/app/db";
import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/app/settings";
import { lisbonDay } from "@/lib/app/weekly/core";
import { sendTransactional } from "@/lib/mail/transactional";
import { costMicroUsd, microUsdToEur, type TokenUsage } from "./pricing";

/**
 * APP-556/559 · AI spend: one AiUsage row per call (every attempt, failed ones too, since the provider bills them), the
 * admin totals, the daily e-mail alert and the monthly cap. No CV or message text ever reaches these rows.
 */
/** "VERIFY" (round 9): the Haiku 5.5 second-pass verifier, recorded separately. */
export const AI_USAGE_KINDS = ["JOB_PREP", "MESSAGE", "LETTER", "REVIEW", "LANGUAGE", "CREATE", "VERIFY"] as const;
export type AiUsageKind = (typeof AI_USAGE_KINDS)[number];
export const AI_USAGE_OUTCOMES = ["ok", "rejected", "refusal", "max_tokens", "error", "injection"] as const;
export type AiUsageOutcome = (typeof AI_USAGE_OUTCOMES)[number];
export type AiQueue = "JOB_PREP" | "CV_AI";

/** What the worker sends with a result or a failure. Anything malformed is dropped (a bad report must never block a result). */
export type WorkerUsage = TokenUsage & { attempt: number; outcome: AiUsageOutcome; /** index of the call inside its claim (every attempt, Codex run, fallback and verifier call; R3-I2) */ call?: number };

const int = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.min(Math.round(x), 50_000_000) : 0);
/** Parses the `usage` array of one worker report (each report carries the calls of one model request: at most 6). */
export function parseWorkerUsage(raw: unknown): WorkerUsage[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];
  const out: WorkerUsage[] = [];
  for (const r of list.slice(0, 6)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const model = typeof o.model === "string" && /^[a-z0-9.-]{3,40}$/.test(o.model) ? o.model : null;
    if (!model) continue;
    const outcome = (AI_USAGE_OUTCOMES as readonly string[]).includes(String(o.outcome)) ? (o.outcome as AiUsageOutcome) : "ok";
    out.push({
      model,
      attempt: Math.max(1, Math.min(int(o.attempt) || 1, 9)),
      // Codex provider: a claim can make more than 10 runs (two Codex runs per attempt, a Claude fallback, the verifier);
      // a lower cap would fold distinct calls onto one idempotency key and drop them.
      ...(o.call !== undefined ? { call: Math.min(int(o.call), 99) } : {}),
      outcome,
      inputTokens: int(o.inputTokens),
      outputTokens: int(o.outputTokens),
      cacheReadTokens: int(o.cacheReadTokens),
      cacheWriteTokens: int(o.cacheWriteTokens),
    });
  }
  return out;
}

/** Lisbon day (YYYY-MM-DD) and month (YYYY-MM) of a moment. */
export const lisbonMonth = (d: Date) => lisbonDay(d).slice(0, 7);
/** The UTC instant a Lisbon calendar day starts (Lisbon is UTC+0 or UTC+1). */
export function lisbonDayStart(ymd: string): Date {
  for (const offsetH of [1, 0]) {
    const t = new Date(new Date(`${ymd}T00:00:00Z`).getTime() - offsetH * 3_600_000);
    if (lisbonDay(t) === ymd && lisbonDay(new Date(t.getTime() - 1)) !== ymd) return t;
  }
  return new Date(`${ymd}T00:00:00Z`);
}

/** Pure: the cap stops new work once the month's spend reaches it (0 = no cap). */
export const capReached = (monthEur: number, capEur: number) => capEur > 0 && monthEur >= capEur;
/** Pure: the alert is due once the day's spend is at or above the threshold (sent at most once a day, see claimAlertDay). */
export const crossesAlert = (beforeEur: number, afterEur: number, thresholdEur: number) => thresholdEur > 0 && beforeEur < thresholdEur && afterEur >= thresholdEur;

export type AiSpend = {
  todayEur: number;
  monthEur: number;
  todayCalls: number;
  monthCalls: number;
  byKind: { kind: string; todayEur: number; monthEur: number; calls: number; tokens: { input: number; output: number; cacheRead: number; cacheWrite: number } }[];
};

/** Today's and this month's spend (Lisbon calendar), in euros, with a split per kind. Summed in the database (M5). */
export async function aiSpend(now = new Date()): Promise<AiSpend> {
  const day = lisbonDay(now);
  const monthStart = lisbonDayStart(`${lisbonMonth(now)}-01`);
  const dayStart = lisbonDayStart(day);
  const sums = { costMicroUsd: true, inputTokens: true, outputTokens: true, cacheReadTokens: true, cacheWriteTokens: true } as const;
  const [month, today] = await Promise.all([
    appDb().aiUsage.groupBy({ by: ["kind"], where: { createdAt: { gte: monthStart } }, _sum: sums, _count: { _all: true } }),
    appDb().aiUsage.groupBy({ by: ["kind"], where: { createdAt: { gte: dayStart } }, _sum: sums, _count: { _all: true } }),
  ]);
  const byKind = month.map((m) => {
    const t = today.find((x) => x.kind === m.kind);
    return {
      kind: m.kind,
      monthEur: microUsdToEur(m._sum.costMicroUsd ?? 0),
      todayEur: microUsdToEur(t?._sum.costMicroUsd ?? 0),
      calls: m._count._all,
      tokens: { input: m._sum.inputTokens ?? 0, output: m._sum.outputTokens ?? 0, cacheRead: m._sum.cacheReadTokens ?? 0, cacheWrite: m._sum.cacheWriteTokens ?? 0 },
    };
  });
  const total = (rows: typeof month) => rows.reduce((n, r) => n + (r._sum.costMicroUsd ?? 0), 0);
  const calls = (rows: typeof month) => rows.reduce((n, r) => n + r._count._all, 0);
  return { todayEur: microUsdToEur(total(today)), monthEur: microUsdToEur(total(month)), todayCalls: calls(today), monthCalls: calls(month), byKind: byKind.sort((a, b) => b.monthEur - a.monthEur) };
}

/**
 * True while the month's spend has reached the cap. Since the Codex provider (2026-12-08) the cap stops only Claude-billed
 * calls: a worker that offers Codex still gets work (routing.ts), and new requests are still taken while such a worker
 * has claimed recently (aiRequestsPaused). The in-app executor (Claude only) stops here as before.
 */
export async function aiPaused(now = new Date()): Promise<boolean> {
  const s = await getAppSettings();
  if (!(s.aiMonthlyCapEur > 0)) return false;
  return capReached((await aiSpend(now)).monthEur, s.aiMonthlyCapEur);
}

/** Codex provider · when a worker that offers Codex last claimed (AppSetting, written at most once a minute). */
export const CODEX_SEEN_KEY = "ai_codex_seen_at";
export const CODEX_RECENT_MS = 10 * 60_000;
export async function noteCodexWorker(now = new Date()): Promise<void> {
  try {
    const iso = now.toISOString();
    const stale = new Date(now.getTime() - 60_000).toISOString();
    // ISO strings sort like the times they name: only a marker older than a minute is moved.
    const moved = await prisma.appSetting.updateMany({ where: { key: CODEX_SEEN_KEY, value: { lt: stale } }, data: { value: iso } });
    if (moved.count) return;
    if (!(await prisma.appSetting.findUnique({ where: { key: CODEX_SEEN_KEY } }))) await prisma.appSetting.create({ data: { key: CODEX_SEEN_KEY, value: iso } }).catch(() => undefined);
  } catch {
    /* the marker only decides whether new requests are taken under the cap; never block a claim on it */
  }
}
export async function codexWorkerRecent(now = new Date()): Promise<boolean> {
  const row = await prisma.appSetting.findUnique({ where: { key: CODEX_SEEN_KEY } }).catch(() => null);
  const t = row ? Date.parse(row.value) : NaN;
  return Number.isFinite(t) && now.getTime() - t <= CODEX_RECENT_MS;
}
/**
 * New requests of ONE account: refused ("paused") when the cap is reached, unless the providers that account's consent allows
 * include Codex AND a Codex-capable worker claimed in the last 10 minutes (R2-m3). In "app" executor mode only Claude runs,
 * so the cap alone decides, as before. Claude-only accounts (switch off, older consent) are paused by the cap alone.
 */
export async function aiRequestsPaused(now: Date, providers: readonly AiProvider[]): Promise<boolean> {
  if (!(await aiPaused(now))) return false;
  if (!providers.includes("codex")) return true;
  if ((await getAppSettings()).aiExecutor === "app") return true;
  return !(await codexWorkerRecent(now));
}

/**
 * M4 · the daily alert is sent once per Lisbon day, even when several calls are recorded at the same moment: whoever
 * moves the stored day to today (a conditional update, or the first create) sends it; the others do not.
 */
export const ALERT_DAY_KEY = "ai_daily_alert_sent_day";
/** R2-M5 · gives the day back when the e-mail could not be sent, so a later call today tries again. */
export async function releaseAlertDay(day: string, previous: string | null) {
  if (previous === null) await prisma.appSetting.deleteMany({ where: { key: ALERT_DAY_KEY, value: day } });
  else await prisma.appSetting.updateMany({ where: { key: ALERT_DAY_KEY, value: day }, data: { value: previous } });
}
export async function claimAlertDay(day: string): Promise<boolean> {
  const moved = await prisma.appSetting.updateMany({ where: { key: ALERT_DAY_KEY, NOT: { value: day } }, data: { value: day } });
  if (moved.count) return true;
  const row = await prisma.appSetting.findUnique({ where: { key: ALERT_DAY_KEY } });
  if (row) return false;
  try {
    await prisma.appSetting.create({ data: { key: ALERT_DAY_KEY, value: day } });
    return true;
  } catch {
    return false; // someone else created it first
  }
}

/**
 * Stores the calls of one item and, when today's spend is at or above the alert threshold for the first time today,
 * e-mails the owner (transactional adapter; in local development it lands in .mail-outbox/). Never throws.
 */
/**
 * R4-L3 · whether a paid (non-Codex) provider call was recorded for this item since its current claim started. A "free"
 * failure after such a call is refused (it counts like before): Claude money was spent on this attempt. No claim time
 * (rows claimed before this column existed) → false, as before.
 */
export async function paidUsageSince(queue: AiQueue, itemId: string, claimedAt: Date | null | undefined): Promise<boolean> {
  if (!claimedAt) return false;
  // createdAt is the database clock, claimedAt the app's: 30 s of slack. A free return waits at least FREE_RETRY_BASE_MS
  // (60 s) before the next claim, so the slack never reaches a previous free claim's calls.
  const since = new Date(claimedAt.getTime() - 30_000);
  const n = await appDb().aiUsage.count({ where: { queue, itemId: itemId.slice(0, 191), createdAt: { gte: since }, NOT: { model: { startsWith: "codex-" } } } });
  return n > 0;
}

export async function recordAiUsage(item: { kind: AiUsageKind; queue: AiQueue; itemId: string; learnerId: string | null }, calls: WorkerUsage[], now = new Date(), keyBase?: string) {
  if (!calls.length) return { recorded: 0, alerted: false };
  try {
    // R3-I2: one key per provider call = the server-issued claim token + the call's index in that claim. A report sent
    // twice is stored once; a later claim of the same item has another token. No token (older callers): no key.
    const rows = calls.map((c, i) => ({
      kind: item.kind, queue: item.queue, itemId: item.itemId, learnerId: item.learnerId, model: c.model, attempt: c.attempt, outcome: c.outcome,
      inputTokens: c.inputTokens, outputTokens: c.outputTokens, cacheReadTokens: c.cacheReadTokens, cacheWriteTokens: c.cacheWriteTokens,
      costMicroUsd: costMicroUsd(c),
      callKey: keyBase ? `${keyBase}:${c.call ?? i}`.slice(0, 191) : null,
    }));
    let stored = 0;
    for (const data of rows) {
      try {
        await appDb().aiUsage.create({ data });
        stored++;
      } catch (e) {
        if ((e as { code?: string })?.code !== "P2002") throw e; // duplicate key: already recorded
      }
    }
    if (!stored) return { recorded: 0, alerted: false };
    const s = await getAppSettings();
    let alerted = false;
    if (s.aiDailyAlertEur > 0) {
      const after = await aiSpend(now);
      const day = lisbonDay(now);
      if (after.todayEur >= s.aiDailyAlertEur) {
        const previous = (await prisma.appSetting.findUnique({ where: { key: ALERT_DAY_KEY } }))?.value ?? null;
        if (previous !== day && (await claimAlertDay(day))) {
          alerted = await ownerSpendAlert(after.todayEur, s.aiDailyAlertEur, s.aiMonthlyCapEur, after.monthEur).catch(() => false);
          // R2-M5: not sent → the day is given back, so the next recorded call today tries again.
          if (!alerted) await releaseAlertDay(day, previous).catch(() => undefined);
        }
      }
    }
    return { recorded: stored, alerted };
  } catch (e) {
    console.warn("[app] ai usage not recorded", item.queue, item.itemId, e instanceof Error ? e.message : e);
    return { recorded: 0, alerted: false };
  }
}

const eur = (n: number) => `${n.toFixed(2)} €`;
/** E-mail to the owner through the transactional adapter. In production without an owner address it says so in the log. */
export async function sendOwnerAiAlert(subject: string, text: string): Promise<boolean> {
  // Local development without an owner address: a placeholder, so the message still lands in .mail-outbox/ to be seen.
  const to = process.env.CV_NOTIFY_EMAIL?.trim() || process.env.OWNER_EMAIL?.trim() || (process.env.NODE_ENV !== "production" ? "owner@example.test" : "");
  if (!to) {
    console.error("[app] AI alert NOT sent: set CV_NOTIFY_EMAIL (or OWNER_EMAIL) on the server.", subject);
    return false;
  }
  const r = await sendTransactional({ to, subject, html: `<pre>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`, text, tag: "ai_owner_alert", locale: "en" });
  return !!(r as { ok?: boolean } | undefined)?.ok;
}
async function ownerSpendAlert(todayEur: number, alertEur: number, capEur: number, monthEur: number): Promise<boolean> {
  const text = [
    `AI spend today: ${eur(todayEur)} (alert at ${eur(alertEur)}).`,
    `This month: ${eur(monthEur)}${capEur > 0 ? ` of the ${eur(capEur)} cap` : " (no cap set)"}.`,
    "Details in /admin/app (AI spend). The worker keeps running until the monthly cap is reached.",
  ].join("\n");
  return sendOwnerAiAlert(`[SOJI App] AI spend passed ${eur(alertEur)} today`, text);
}
