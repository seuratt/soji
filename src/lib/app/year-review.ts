import { appDb } from "@/lib/app/db";

/**
 * Year in review (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §7). Effort first; money only when the person
 * chooses to show it. Everything counted inside the calendar year (UTC).
 */
export type YearReview = { year: number; applications: number; interviews: number; platforms: number; hours: number; modules: number; certificate: boolean; earnedCents: number; base: string };

export async function loadYearReview(account: { id: string; financeCurrency: string }, year: number): Promise<YearReview> {
  const from = new Date(`${year}-01-01T00:00:00Z`);
  const to = new Date(`${year + 1}-01-01T00:00:00Z`);
  const apps = await appDb().proApplication.findMany({ where: { accountId: account.id }, select: { id: true, appliedAt: true, company: true, status: true } });
  const [events, sessions, income, modules, cert] = await Promise.all([
    apps.length ? appDb().proApplicationEvent.findMany({ where: { applicationId: { in: apps.map((a) => a.id) }, to: { in: ["INTERVIEW", "TEST"] }, at: { gte: from, lt: to } }, select: { applicationId: true } }) : [],
    appDb().proSession.findMany({ where: { accountId: account.id, date: { gte: from, lt: to } }, select: { platform: true, minutes: true } }),
    appDb().finEntry.findMany({ where: { accountId: account.id, kind: "INCOME", status: "PAID", date: { gte: from, lt: to }, baseCurrency: account.financeCurrency }, select: { platform: true, amountBaseCents: true } }),
    appDb().academyProgress.count({ where: { learnerId: account.id, completedAt: { gte: from, lt: to } } }),
    appDb().academyCertificate.findFirst({ where: { learnerId: account.id, issuedAt: { gte: from, lt: to } }, select: { id: true } }),
  ]);
  const platforms = new Set<string>();
  for (const x of [...sessions.map((s) => s.platform), ...income.map((i) => i.platform), ...apps.filter((a) => a.status === "WORKING").map((a) => a.company)]) if (x) platforms.add(x.trim().toLowerCase());
  return {
    year,
    applications: apps.filter((a) => a.appliedAt && a.appliedAt >= from && a.appliedAt < to).length,
    interviews: new Set(events.map((e) => e.applicationId)).size,
    platforms: platforms.size,
    hours: Math.round(sessions.reduce((s, x) => s + x.minutes, 0) / 60),
    modules,
    certificate: !!cert,
    earnedCents: income.reduce((s, i) => s + (i.amountBaseCents ?? 0), 0),
    base: account.financeCurrency,
  };
}
