import { appDb } from "@/lib/app/db";
import { todayIn } from "@/lib/app/calendar";
import { accountMonth, monthRange } from "./periods";
import { buildMoneySummary, type MoneySummary } from "./money-summary";
import { loadPlatforms } from "./platforms-load";
import type { Entry } from "./finance";

export type SummaryHourly = { key: string; name: string; minutes: number; perHourCents: number | null; perHourReason: string | null; rateCents: number | null; currency: string };

/**
 * Data for Dinheiro › Resumo (APP-526), current month in the account's time zone. The per-platform €/h rows come from the
 * same loader as the Plataformas tab (`loadPlatforms`), so the two never show different numbers (APP-524).
 */
export async function loadMoneySummary(account: { id: string; timezone: string; financeCurrency: string }, now = new Date()): Promise<{
  summary: MoneySummary;
  hourly: SummaryHourly[];
  firstMonth: string | null;
  hasRecords: boolean;
}> {
  const base = account.financeCurrency || "EUR";
  const month = accountMonth(account.timezone, now);
  const today = todayIn(account.timezone, now);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const from = new Date(Date.UTC(y, m - 12, 1));
  const range = monthRange(month);
  const [rows, sessions, goal, first, anySession, platforms] = await Promise.all([
    appDb().finEntry.findMany({ where: { accountId: account.id, date: { gte: from, lt: range.to } }, select: { kind: true, date: true, platform: true, amountCents: true, currency: true, amountBaseCents: true, baseCurrency: true, hours: true, status: true } }),
    appDb().proSession.findMany({ where: { accountId: account.id, date: { gte: range.from, lt: range.to } }, select: { platform: true, minutes: true } }),
    appDb().finGoal.findUnique({ where: { accountId_month: { accountId: account.id, month } } }),
    appDb().finEntry.findFirst({ where: { accountId: account.id, kind: "INCOME" }, orderBy: { date: "asc" }, select: { date: true } }),
    appDb().proSession.findFirst({ where: { accountId: account.id }, select: { id: true } }),
    loadPlatforms(account.id, account.timezone, now),
  ]);
  const entries: Entry[] = rows.map((e) => ({
    kind: e.kind as Entry["kind"],
    date: e.date.toISOString().slice(0, 10),
    platform: e.platform,
    amountCents: e.amountCents,
    currency: e.currency,
    amountBaseCents: e.baseCurrency === base ? e.amountBaseCents : null,
    hours: e.hours == null ? null : Number(e.hours),
    status: e.status as Entry["status"],
  }));
  const summary = buildMoneySummary({ month, today, base, entries, sessions, goal: goal ? { targetCents: goal.targetCents, currency: goal.currency } : null });
  const hourly = platforms.rows
    .filter((r) => r.perHourCents != null || r.perHourReason === "missing_fx")
    .map((r) => ({ key: r.key, name: r.name, minutes: r.minutes, perHourCents: r.perHourCents, perHourReason: r.perHourReason ?? null, rateCents: r.rateCents, currency: r.currency }))
    .sort((a, b) => (b.perHourCents ?? -1) - (a.perHourCents ?? -1));
  return { summary, hourly, firstMonth: first ? first.date.toISOString().slice(0, 7) : null, hasRecords: rows.length > 0 || Boolean(first) || Boolean(anySession) };
}
