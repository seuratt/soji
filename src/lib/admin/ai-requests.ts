import { appDb } from "@/lib/app/db";
import { quotaWeek } from "@/lib/app/cv-ai/core";
import { lisbonDayStart, lisbonMonth } from "@/lib/app/ai/cost";
import { microUsdToEur } from "@/lib/app/ai/pricing";

/**
 * AI requests per person in the App, for the admin overview: preparations per role (JobPrep: CV + message, or message only)
 * and CV AI (AiCvRequest: review, other language, new CV). Every request counts, whatever its outcome; "falhados" says how
 * many ended FAILED. Week = the quota week (Monday, Lisbon), month = this Lisbon month. Cost = AiUsage of that person
 * (every provider call, retries included). Counts only: no CV or message text is read.
 */
export type AiRequestRow = {
  accountId: string;
  name: string;
  email: string;
  prep: { total: number; week: number; month: number };
  cv: { total: number; week: number; month: number };
  failed: number;
  monthEur: number;
  totalEur: number;
};

type Count = { accountId: string; _count: { _all: number } };
const toMap = (rows: Count[]) => new Map(rows.map((r) => [r.accountId, r._count._all]));

export async function aiRequestsByAccount(now = new Date()) {
  const db = appDb();
  const weekOf = new Date(`${quotaWeek(now)}T00:00:00Z`);
  const monthStart = lisbonDayStart(`${lisbonMonth(now)}-01`);
  const [prepAll, prepWeek, prepMonth, prepFailed, cvAll, cvWeek, cvMonth, cvFailed, costAll, costMonth] = await Promise.all([
    db.jobPrep.groupBy({ by: ["accountId"], _count: { _all: true } }),
    db.jobPrep.groupBy({ by: ["accountId"], where: { weekOf }, _count: { _all: true } }),
    db.jobPrep.groupBy({ by: ["accountId"], where: { createdAt: { gte: monthStart } }, _count: { _all: true } }),
    db.jobPrep.groupBy({ by: ["accountId"], where: { status: "FAILED" }, _count: { _all: true } }),
    db.aiCvRequest.groupBy({ by: ["accountId"], _count: { _all: true } }),
    db.aiCvRequest.groupBy({ by: ["accountId"], where: { weekOf }, _count: { _all: true } }),
    db.aiCvRequest.groupBy({ by: ["accountId"], where: { createdAt: { gte: monthStart } }, _count: { _all: true } }),
    db.aiCvRequest.groupBy({ by: ["accountId"], where: { status: "FAILED" }, _count: { _all: true } }),
    db.aiUsage.groupBy({ by: ["learnerId"], where: { learnerId: { not: null } }, _sum: { costMicroUsd: true } }),
    db.aiUsage.groupBy({ by: ["learnerId"], where: { learnerId: { not: null }, createdAt: { gte: monthStart } }, _sum: { costMicroUsd: true } }),
  ]);
  const m = {
    prepAll: toMap(prepAll), prepWeek: toMap(prepWeek), prepMonth: toMap(prepMonth), prepFailed: toMap(prepFailed),
    cvAll: toMap(cvAll), cvWeek: toMap(cvWeek), cvMonth: toMap(cvMonth), cvFailed: toMap(cvFailed),
  };
  const cost = (rows: { learnerId: string | null; _sum: { costMicroUsd: number | null } }[]) =>
    new Map(rows.map((r) => [r.learnerId ?? "", r._sum.costMicroUsd ?? 0]));
  const costA = cost(costAll);
  const costM = cost(costMonth);
  const ids = [...new Set([...m.prepAll.keys(), ...m.cvAll.keys()])];
  const people = ids.length
    ? await db.academyLearner.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } })
    : [];
  const who = new Map(people.map((p) => [p.id, p]));
  const n = (map: Map<string, number>, id: string) => map.get(id) ?? 0;
  const rows: AiRequestRow[] = ids.map((id) => ({
    accountId: id,
    name: who.get(id)?.name ?? "Conta apagada",
    email: who.get(id)?.email ?? "—",
    prep: { total: n(m.prepAll, id), week: n(m.prepWeek, id), month: n(m.prepMonth, id) },
    cv: { total: n(m.cvAll, id), week: n(m.cvWeek, id), month: n(m.cvMonth, id) },
    failed: n(m.prepFailed, id) + n(m.cvFailed, id),
    monthEur: microUsdToEur(costM.get(id) ?? 0),
    totalEur: microUsdToEur(costA.get(id) ?? 0),
  }));
  rows.sort((a, b) => b.prep.week + b.cv.week - (a.prep.week + a.cv.week) || b.prep.total + b.cv.total - (a.prep.total + a.cv.total));
  const sum = (f: (r: AiRequestRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    week: quotaWeek(now),
    month: lisbonMonth(now),
    rows,
    totals: {
      people: rows.length,
      total: sum((r) => r.prep.total + r.cv.total),
      week: sum((r) => r.prep.week + r.cv.week),
      month: sum((r) => r.prep.month + r.cv.month),
      peopleWeek: rows.filter((r) => r.prep.week + r.cv.week > 0).length,
    },
  };
}
