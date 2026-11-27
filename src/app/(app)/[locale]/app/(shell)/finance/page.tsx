import { accountMonth, monthRange } from "@/lib/app/periods";
import { trialPreviewPrice } from "@/lib/pro/account-price";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { FINANCE_COPY } from "@/lib/app/copy-finance";
import { FinanceBoard, type FinRow } from "@/components/app/finance-board";
import { WORK_COPY } from "@/lib/app/copy-work";
import { suggestWork } from "@/lib/app/work";
import { LockedPreview } from "@/components/app/states";
import { BalanceTile } from "@/components/app/money";
import { byCurrency, hourlyByPlatform, monthly, projection, goalPace, totals, type Entry } from "@/lib/app/finance";
import { FX_CURRENCIES, getEcbHistory, pairSeries } from "@/lib/app/fx";
import { todayIn } from "@/lib/app/calendar";
import { intlLocale } from "@/lib/app/money";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: FINANCE_COPY[appLocale((await params).locale)].title };
}

const shiftMonth = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/** Finance ("Balances", APP-221…224). Pro feature; downgraded accounts read and export; free never-paid see a locked preview. */
export default async function FinancePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ m?: string; add?: string; work?: string; goal?: string }> }) {
  const l = appLocale((await params).locale);
  const c = FINANCE_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  if (!ent.can("finance", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <div className="grid gap-4 sm:grid-cols-3">
            {/* UX F1: the sample says "Example" in the page's language. */}
            <BalanceTile cents={81250} currency="USD" locale={l} caption={`USD · ${APP_COPY[l].example}`} />
            <BalanceTile cents={21000} currency="EUR" locale={l} caption={`EUR · ${APP_COPY[l].example}`} />
            <BalanceTile cents={0} currency="GBP" locale={l} caption={`GBP · ${APP_COPY[l].example}`} />
          </div>
        </LockedPreview>
      </div>
    );
  }
  const today = todayIn(account.timezone);
  const current = accountMonth(account.timezone); // APP-524: same month definition as Plataformas
  const { m, add, work: openWork, goal: goalParam } = await searchParams;
  const month = m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : current;
  const from = shiftMonth(current, -11);
  const base = account.financeCurrency;

  const [all, goal, ecb, works, monthSessions] = await Promise.all([
    appDb().finEntry.findMany({ where: { accountId: account.id, date: { gte: new Date(`${shiftMonth(month < from ? month : from, 0)}-01T00:00:00Z`) } }, orderBy: { date: "desc" } }),
    appDb().finGoal.findUnique({ where: { accountId_month: { accountId: account.id, month } } }),
    getEcbHistory(),
    appDb().proWork.findMany({ where: { accountId: account.id }, select: { id: true, title: true, company: true, payType: true, rateCents: true, currency: true, status: true } }),
    // APP-524: the month's hour log, so "€/h real" uses the same rule as Plataformas and the annual report.
    appDb().proSession.findMany({ where: { accountId: account.id, date: { gte: monthRange(month).from, lt: monthRange(month).to } }, select: { platform: true, minutes: true } }),
  ]);
  const toEntry = (e: (typeof all)[number]): Entry & { id: string; project: string | null; category: string | null; workId: string | null } => ({
    id: e.id,
    kind: e.kind as Entry["kind"],
    date: e.date.toISOString().slice(0, 10),
    platform: e.platform,
    project: e.project,
    category: e.category,
    amountCents: e.amountCents,
    currency: e.currency,
    amountBaseCents: e.baseCurrency === base ? e.amountBaseCents : null,
    hours: e.hours == null ? null : Number(e.hours),
    status: e.status as Entry["status"],
    workId: e.workId,
  });
  const entries = all.map(toEntry);
  const inMonth = entries.filter((e) => e.date.startsWith(month));
  const t = totals(inMonth);
  // Spec 2026-11-12 §5: paid income this month by work, and "link to X?" for older incomes written by hand.
  const wc = WORK_COPY[l].finance;
  const workTitle = new Map(works.map((w) => [w.id, w.title]));
  const sums = new Map<string | null, number>();
  for (const e of inMonth) if (e.kind === "INCOME" && e.status === "PAID" && e.amountBaseCents != null) sums.set(e.workId && workTitle.has(e.workId) ? e.workId : null, (sums.get(e.workId && workTitle.has(e.workId) ? e.workId : null) ?? 0) + e.amountBaseCents);
  const byWork = works.length ? [...sums].map(([id, cents]) => ({ id, title: id ? workTitle.get(id)! : wc.other, cents })).sort((a, b) => b.cents - a.cents) : [];
  const suggestions: Record<string, { id: string; title: string }> = {};
  for (const e of inMonth) {
    if (e.kind !== "INCOME" || e.workId) continue;
    const w = suggestWork(e, works);
    if (w) suggestions[e.id] = { id: w.id, title: w.title };
  }
  const top = byCurrency(inMonth).find((b) => b.currency !== base)?.currency ?? (base === "EUR" ? "USD" : "EUR");
  const points = pairSeries(ecb, top, base);
  const monthFmt = new Intl.DateTimeFormat(intlLocale(l), { month: "long", year: "numeric", timeZone: "UTC" });
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(current, -i)).map((k) => ({ key: k, label: monthFmt.format(new Date(`${k}-01T12:00:00Z`)) }));
  if (!months.some((x) => x.key === month)) months.push({ key: month, label: monthFmt.format(new Date(`${month}-01T12:00:00Z`)) });

  return (
    <><Link className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline" href={appPath(l,"/finance/statement")}>{STATEMENT_COPY[l].title}<ArrowRight className="size-4" aria-hidden /></Link><FinanceBoard
      c={c}
      locale={l}
      month={month}
      months={months}
      base={base}
      currencies={[...FX_CURRENCIES]}
      rows={inMonth as FinRow[]}
      s={{
        totals: t,
        balances: byCurrency(inMonth),
        hourly: hourlyByPlatform(inMonth, monthSessions, new Map(works.filter((w) => w.company).map((w) => [w.id, w.company!]))),
        monthly: monthly(entries, from, current),
        goalCents: goal?.targetCents ?? null,
        projectionCents: projection(t.paid, month, today),
        pace: goal ? goalPace(t.paid, goal.targetCents, month, today) : null,
      }}
      fx={points.length ? { pair: `${top}/${base}`, points, date: points.at(-1)?.date ?? null } : null}
      canEdit={ent.can("finance", "edit")}
      monthHref={`${appPath(l, "/finance")}?m=`}
      exportHref={appPath(l, "/finance/export")}
      work={{ works, wc, byWork, suggestions, openWith: typeof openWork === "string" ? openWork : null, openIncome: add === "income" }}
      openGoal={goalParam === "1"}
    /></>
  );
}
