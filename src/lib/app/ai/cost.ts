import { appDb } from "@/lib/app/db";
import { getAppSettings } from "@/lib/app/settings";
import { lisbonDay } from "@/lib/app/weekly/core";
import { sendTransactional } from "@/lib/mail/transactional";
import { costMicroUsd, microUsdToEur, type TokenUsage } from "./pricing";

/**
 * APP-556/559 · AI spend: one AiUsage row per call (every attempt, failed ones too, since the provider bills them), the
 * admin totals, the daily e-mail alert and the monthly cap. No CV or message text ever reaches these rows.
 */
export const AI_USAGE_KINDS = ["JOB_PREP", "MESSAGE", "LETTER", "REVIEW", "LANGUAGE", "CREATE"] as const;
export type AiUsageKind = (typeof AI_USAGE_KINDS)[number];
export const AI_USAGE_OUTCOMES = ["ok", "rejected", "refusal", "max_tokens", "error", "injection"] as const;
export type AiUsageOutcome = (typeof AI_USAGE_OUTCOMES)[number];
export type AiQueue = "JOB_PREP" | "CV_AI";

/** What the worker sends with a result or a failure. Anything malformed is dropped (a bad report must never block a result). */
export type WorkerUsage = TokenUsage & { attempt: number; outcome: AiUsageOutcome };

const int = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.min(Math.round(x), 50_000_000) : 0);
/** Parses the `usage` array of a worker request: at most 6 calls per item (3 attempts, each possibly a fallback). */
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

/** Pure: the cap stops new work once the month's spend reaches it (0 = no cap). */
export const capReached = (monthEur: number, capEur: number) => capEur > 0 && monthEur >= capEur;
/** Pure: the alert fires once, on the call that takes the day's spend from below the threshold to at or above it. */
export const crossesAlert = (beforeEur: number, afterEur: number, thresholdEur: number) => thresholdEur > 0 && beforeEur < thresholdEur && afterEur >= thresholdEur;

export type AiSpend = {
  todayEur: number;
  monthEur: number;
  todayCalls: number;
  monthCalls: number;
  byKind: { kind: string; todayEur: number; monthEur: number; calls: number; tokens: { input: number; output: number; cacheRead: number; cacheWrite: number } }[];
};

/** Today's and this month's spend (Lisbon calendar), in euros, with a split per kind. */
export async function aiSpend(now = new Date()): Promise<AiSpend> {
  const month = lisbonMonth(now);
  const day = lisbonDay(now);
  // From a day before the month starts in UTC (Lisbon is UTC+0/+1); filtered by the Lisbon month below.
  const since = new Date(`${month}-01T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - 1);
  const rows = await appDb().aiUsage.findMany({
    where: { createdAt: { gte: since } },
    select: { kind: true, createdAt: true, costMicroUsd: true, inputTokens: true, outputTokens: true, cacheReadTokens: true, cacheWriteTokens: true },
  });
  const kinds = new Map<string, AiSpend["byKind"][number]>();
  let today = 0;
  let monthMicro = 0;
  let todayCalls = 0;
  let monthCalls = 0;
  for (const r of rows) {
    if (lisbonMonth(r.createdAt) !== month) continue;
    const isToday = lisbonDay(r.createdAt) === day;
    monthMicro += r.costMicroUsd;
    monthCalls++;
    if (isToday) {
      today += r.costMicroUsd;
      todayCalls++;
    }
    const k = kinds.get(r.kind) ?? { kind: r.kind, todayEur: 0, monthEur: 0, calls: 0, tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
    k.monthEur += microUsdToEur(r.costMicroUsd);
    if (isToday) k.todayEur += microUsdToEur(r.costMicroUsd);
    k.calls++;
    k.tokens.input += r.inputTokens;
    k.tokens.output += r.outputTokens;
    k.tokens.cacheRead += r.cacheReadTokens;
    k.tokens.cacheWrite += r.cacheWriteTokens;
    kinds.set(r.kind, k);
  }
  return { todayEur: microUsdToEur(today), monthEur: microUsdToEur(monthMicro), todayCalls, monthCalls, byKind: [...kinds.values()].sort((a, b) => b.monthEur - a.monthEur) };
}

/** True while the month's spend has reached the cap: claims return nothing and new requests get the "paused" message. */
export async function aiPaused(now = new Date()): Promise<boolean> {
  const s = await getAppSettings();
  if (!(s.aiMonthlyCapEur > 0)) return false;
  return capReached((await aiSpend(now)).monthEur, s.aiMonthlyCapEur);
}

/**
 * Stores the calls of one item and, when today's spend just passed the alert threshold, e-mails the owner (through the
 * transactional adapter: in local development it lands in .mail-outbox/). Never throws: losing a usage row must not lose a result.
 */
export async function recordAiUsage(item: { kind: AiUsageKind; queue: AiQueue; itemId: string; learnerId: string | null }, calls: WorkerUsage[], now = new Date()) {
  if (!calls.length) return { recorded: 0, alerted: false };
  try {
    const before = await aiSpend(now);
    const rows = calls.map((c) => ({
      kind: item.kind, queue: item.queue, itemId: item.itemId, learnerId: item.learnerId, model: c.model, attempt: c.attempt, outcome: c.outcome,
      inputTokens: c.inputTokens, outputTokens: c.outputTokens, cacheReadTokens: c.cacheReadTokens, cacheWriteTokens: c.cacheWriteTokens,
      costMicroUsd: costMicroUsd(c),
    }));
    for (const data of rows) await appDb().aiUsage.create({ data });
    const added = rows.reduce((n, r) => n + microUsdToEur(r.costMicroUsd), 0);
    const s = await getAppSettings();
    const alerted = crossesAlert(before.todayEur, before.todayEur + added, s.aiDailyAlertEur);
    if (alerted) await ownerSpendAlert(before.todayEur + added, s.aiDailyAlertEur, s.aiMonthlyCapEur, before.monthEur + added).catch(() => undefined);
    return { recorded: rows.length, alerted };
  } catch (e) {
    console.warn("[app] ai usage not recorded", item.queue, item.itemId, e instanceof Error ? e.message : e);
    return { recorded: 0, alerted: false };
  }
}

const eur = (n: number) => `${n.toFixed(2)} €`;
async function ownerSpendAlert(todayEur: number, alertEur: number, capEur: number, monthEur: number) {
  // Local development without an owner address: a placeholder, so the message still lands in .mail-outbox/ to be seen.
  const to = process.env.CV_NOTIFY_EMAIL?.trim() || process.env.OWNER_EMAIL?.trim() || (process.env.NODE_ENV !== "production" ? "owner@example.test" : "");
  if (!to) return;
  const text = [
    `AI spend today: ${eur(todayEur)} (alert at ${eur(alertEur)}).`,
    `This month: ${eur(monthEur)}${capEur > 0 ? ` of the ${eur(capEur)} cap` : " (no cap set)"}.`,
    "Details in /admin/app (AI spend). The worker keeps running until the monthly cap is reached.",
  ].join("\n");
  await sendTransactional({ to, subject: `[SOJI App] AI spend passed ${eur(alertEur)} today`, html: `<pre>${text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`, text, tag: "ai_spend_alert", locale: "en" });
}
