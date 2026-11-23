import { appDb } from "@/lib/app/db";

/** One work with what it brought in (base currency of the account's finance; incomes without an FX rate are left out). */
export type WorkRow = {
  id: string;
  applicationId: string | null;
  title: string;
  company: string | null;
  payType: string;
  fixedPeriod: string | null;
  rateCents: number | null;
  currency: string;
  startDate: string | null;
  endDate: string | null;
  status: "ACTIVE" | "PAUSED" | "ENDED";
  notes: string | null;
  monthCents: number;
  totalCents: number;
  hours: number;
  incomes: number;
};

export async function loadWorks(accountId: string, now: Date): Promise<{ rows: WorkRow[]; base: string }> {
  const [works, acc] = await Promise.all([
    appDb().proWork.findMany({ where: { accountId }, orderBy: [{ status: "asc" }, { startDate: "desc" }] }),
    appDb().academyLearner.findUnique({ where: { id: accountId }, select: { financeCurrency: true } }),
  ]);
  const entries = works.length
    ? await appDb().finEntry.findMany({ where: { accountId, kind: "INCOME", workId: { in: works.map((w) => w.id) } }, select: { workId: true, date: true, amountBaseCents: true, hours: true } })
    : [];
  const month = now.toISOString().slice(0, 7);
  const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
  const order = { ACTIVE: 0, PAUSED: 1, ENDED: 2 } as const;
  const rows = works.map((w) => {
    const mine = entries.filter((e) => e.workId === w.id);
    return {
      id: w.id,
      applicationId: w.applicationId,
      title: w.title,
      company: w.company,
      payType: w.payType,
      fixedPeriod: w.fixedPeriod,
      rateCents: w.rateCents,
      currency: w.currency,
      startDate: ymd(w.startDate),
      endDate: ymd(w.endDate),
      status: (["ACTIVE", "PAUSED", "ENDED"].includes(w.status) ? w.status : "ACTIVE") as WorkRow["status"],
      notes: w.notes,
      monthCents: mine.filter((e) => e.date.toISOString().slice(0, 7) === month).reduce((s, e) => s + (e.amountBaseCents ?? 0), 0),
      totalCents: mine.reduce((s, e) => s + (e.amountBaseCents ?? 0), 0),
      hours: mine.reduce((s, e) => s + Number(e.hours ?? 0), 0),
      incomes: mine.length,
    };
  });
  rows.sort((a, b) => order[a.status] - order[b.status]);
  return { rows, base: acc?.financeCurrency ?? "EUR" };
}
