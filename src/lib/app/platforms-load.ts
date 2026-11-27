import { appDb } from "@/lib/app/db";
import { buildPanel, type PanelRow } from "./platforms";

/** Platforms panel data for one account and the current month (spec PRO v2 §5–6). */
export async function loadPlatforms(accountId: string, now = new Date()): Promise<{ rows: PanelRow[]; baseCurrency: string; sessions: { id: string; platform: string; date: string; minutes: number; note: string | null }[] }> {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const [acc, platforms, applications, works, income, monthSessions, recent] = await Promise.all([
    appDb().academyLearner.findUnique({ where: { id: accountId }, select: { financeCurrency: true } }),
    appDb().proPlatform.findMany({ where: { accountId } }),
    appDb().proApplication.findMany({ where: { accountId }, select: { company: true, status: true } }),
    appDb().proWork.findMany({ where: { accountId }, select: { id: true, company: true, status: true } }),
    appDb().finEntry.findMany({ where: { accountId, kind: "INCOME", date: { gte: start, lt: end } }, select: { platform: true, workId: true, amountBaseCents: true, baseCurrency: true, status: true, hours: true } }),
    appDb().proSession.findMany({ where: { accountId, date: { gte: start, lt: end } }, select: { platform: true, minutes: true } }),
    appDb().proSession.findMany({ where: { accountId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30, select: { id: true, platform: true, date: true, minutes: true, note: true } }),
  ]);
  return {
    rows: buildPanel({ platforms, applications, works, income: income.map((e) => ({ platform: e.platform, workId: e.workId, status: e.status, amountBaseCents: e.baseCurrency === (acc?.financeCurrency ?? "EUR") ? e.amountBaseCents : null, hours: e.hours == null ? null : Number(e.hours) })), sessions: monthSessions }),
    baseCurrency: acc?.financeCurrency ?? "EUR",
    sessions: recent.map((s) => ({ ...s, date: s.date.toISOString().slice(0, 10) })),
  };
}
