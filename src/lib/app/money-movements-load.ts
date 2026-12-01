import { appDb } from "@/lib/app/db";
import { suggestWork } from "./work";
import { accountMonth } from "./periods";
import { periodRange, shiftMonth, type Movement, type MovementPeriod } from "./money-movements";

export type MovementsData = {
  period: MovementPeriod;
  currentMonth: string;
  base: string;
  rows: Movement[];
  /** Months offered in "Outro mês…": the next 3 months (pending income can be dated ahead) and the last 24, newest first. */
  months: string[];
  /** Platforms and works for the edit dialog's suggestions. */
  platforms: string[];
  works: { id: string; title: string; company: string | null }[];
  /** APP-539 M1: income without a project → the one project its platform/project name matches (`suggestWork`, as in v1). */
  suggestions: Record<string, { id: string; title: string }>;
};

/**
 * Data for Dinheiro › Movimentos (APP-527): the entries of one period (month or year, account time zone for "current"),
 * with `locked` for entries inside a closed monthly check (they cannot be edited or deleted, same rule as the actions).
 */
export async function loadMoneyMovements(account: { id: string; timezone: string; financeCurrency: string }, period: MovementPeriod, now = new Date()): Promise<MovementsData> {
  const base = account.financeCurrency || "EUR";
  const currentMonth = accountMonth(account.timezone, now);
  const range = periodRange(period);
  const [rows, closed, platforms, works] = await Promise.all([
    appDb().finEntry.findMany({ where: { accountId: account.id, date: { gte: range.from, lt: range.to } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    appDb().finStatement.findMany({ where: { accountId: account.id, closedAt: { not: null } }, select: { period: true, platform: true, currency: true } }),
    appDb().finEntry.findMany({ where: { accountId: account.id, platform: { not: null } }, distinct: ["platform"], select: { platform: true }, take: 50, orderBy: { date: "desc" } }),
    appDb().proWork.findMany({ where: { accountId: account.id }, select: { id: true, title: true, company: true }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const closedKey = new Set(closed.map((c) => `${c.period}|${c.platform}|${c.currency}`));
  const movements: Movement[] = rows.map((e) => ({
    id: e.id,
    kind: e.kind === "EXPENSE" ? "EXPENSE" : "INCOME",
    status: e.status === "PENDING" ? "PENDING" : "PAID",
    date: e.date.toISOString().slice(0, 10),
    platform: e.platform,
    project: e.project,
    category: e.category,
    amountCents: e.amountCents,
    currency: e.currency,
    amountBaseCents: e.baseCurrency === base ? e.amountBaseCents : null,
    hours: e.hours == null ? null : Number(e.hours),
    workId: e.workId,
    createdAt: e.createdAt.toISOString(),
    locked: Boolean(e.earningPeriod && e.platform && closedKey.has(`${e.earningPeriod}|${e.platform}|${e.currency}`)),
  }));
  const suggestions: Record<string, { id: string; title: string }> = {};
  for (const e of rows) {
    if (e.kind !== "INCOME" || e.workId) continue;
    const w = suggestWork(e, works);
    if (w) suggestions[e.id] = { id: w.id, title: w.title };
  }
  return {
    period,
    currentMonth,
    base,
    rows: movements,
    months: Array.from({ length: 27 }, (_, i) => shiftMonth(currentMonth, 3 - i)),
    platforms: platforms.map((p) => p.platform!).filter(Boolean),
    works,
    suggestions,
  };
}
