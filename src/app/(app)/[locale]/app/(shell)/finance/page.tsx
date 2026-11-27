import { trialPreviewPrice } from "@/lib/pro/account-price";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { FINANCE_COPY } from "@/lib/app/copy-finance";
import { LockedPreview } from "@/components/app/states";
import { BalanceTile } from "@/components/app/money";
import { FinanceSection } from "@/components/app/finance-section";
import { MoneyPlatformsView } from "@/components/app/v2/screens/money/platforms";
import { loadMoneyPlatforms } from "@/lib/app/money-platforms-load";
import { MONEY_PLATFORMS_COPY } from "@/lib/app/copy-money-platforms";
import { PLATFORMS_COPY } from "@/lib/app/copy-platforms";
import { WORK_COPY } from "@/lib/app/copy-work";
import { MoneyPage } from "@/components/app/v2/screens/money/money-page";
import { MoneySummaryView } from "@/components/app/v2/screens/money/summary";
import { loadMoneySummary } from "@/lib/app/money-summary-load";
import { MoneyMovementsView } from "@/components/app/v2/screens/money/movements";
import { loadMoneyMovements } from "@/lib/app/money-movements-load";
import { parsePeriod, shiftMonth } from "@/lib/app/money-movements";
import { accountMonth } from "@/lib/app/periods";
import { accountToday } from "@/lib/app/date-guards";
import { FX_CURRENCIES } from "@/lib/app/fx";
import { intlLocale } from "@/lib/app/money";
import { MONEY_V2_COPY, moneyTab } from "@/lib/app/copy-money-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { readyOverride, screenReady, V2_SCREENS } from "@/lib/app/v2-screens";
import { toSearchParams } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Search> }) {
  const l = appLocale((await params).locale);
  // APP-526: the v2 page is "Dinheiro" (three tabs); v1 keeps "Finanças".
  const v2 = (await currentUiVersion()) === "v2" && screenReady("money", readyOverride(toSearchParams(await searchParams)) ?? V2_SCREENS);
  return { title: v2 ? MONEY_V2_COPY[l].title : FINANCE_COPY[l].title };
}

type Search = { m?: string; add?: string; work?: string; goal?: string; tab?: string; p?: string; t?: string } & Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Finance ("Balances", APP-221…224). Pro feature; downgraded accounts read and export; free never-paid see a locked preview. */
export default async function FinancePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Search> }) {
  const l = appLocale((await params).locale);
  const c = FINANCE_COPY[l];
  const search = await searchParams;
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const m = one(search.m);
  const add = one(search.add);
  const openWork = one(search.work);
  const goalParam = one(search.goal);

  // APP-525–528: the v2 Dinheiro page (three tabs + Ferramentas); V2_SCREENS.money is on since APP-528.
  if ((await currentUiVersion()) === "v2" && screenReady("money", readyOverride(toSearchParams(search)) ?? V2_SCREENS)) {
    const mc = MONEY_V2_COPY[l];
    const tab = moneyTab(search.tab);
    const canView = ent.can("finance", "view");
    const canEdit = ent.can("finance", "edit");
    const tools = {
      vault: appPath(l, "/vault"),
      report: appPath(l, "/report"),
      year: appPath(l, "/year"),
      calculator: appPath(l, "/calculator"),
      payouts: appPath(l, "/payouts"),
      statement: appPath(l, "/finance/statement"),
    };
    // APP-526–528: the three tabs are v2 (Resumo, Movimentos, Plataformas); the v1 boards stay for v1 only.
    const summary = canView && tab === "summary" ? await loadMoneySummary(account) : null;
    // APP-527: Movimentos is v2 (period ?p=, type ?t=, grouped by day, ⋯ with Desfazer).
    const movements = canView && tab === "movements" ? await loadMoneyMovements(account, parsePeriod(search.p, accountMonth(account.timezone))) : null;
    // APP-528: Plataformas is v2 (list, platform panel with works and hours, pulse dialog).
    const platforms = canView && tab === "platforms" ? await loadMoneyPlatforms(account, canEdit) : null;
    const monthFmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(l), { ...opts, timeZone: "UTC" });
    const nameOf = (ym: string, opts: Intl.DateTimeFormatOptions) => monthFmt(opts).format(new Date(`${ym}-15T12:00:00Z`)).replace(".", "");
    return (
      <MoneyPage c={mc} tab={tab} access={!canView ? "locked" : canEdit ? "edit" : "read"} tools={tools} showFootnote={canView} hidePrimary={summary ? !summary.hasRecords : movements ? movements.rows.length === 0 : platforms ? platforms.rows.length === 0 : false}>
        {canView &&
          (tab === "summary" && summary ? (
            <MoneySummaryView
              c={mc.summary}
              locale={l}
              canEdit={canEdit}
              platformsHref={`${appPath(l, "/finance")}?tab=platforms`}
              statementHref={tools.statement}
              movementsHref={`${appPath(l, "/finance")}?tab=movements`}
              openGoal={goalParam === "1"}
              data={{
                summary: summary.summary,
                hourly: summary.hourly,
                hasRecords: summary.hasRecords,
                monthName: nameOf(summary.summary.month, { month: "long" }),
                barLabels: Object.fromEntries(summary.summary.bars.map((b) => [b.month, nameOf(b.month, { month: "short" })])),
                firstMonthName: summary.firstMonth ? nameOf(summary.firstMonth, summary.firstMonth.slice(0, 4) === summary.summary.month.slice(0, 4) ? { month: "long" } : { month: "long", year: "numeric" }) : null,
              }}
            />
          ) : tab === "movements" && movements ? (
            <MoneyMovementsView
              c={mc.movements}
              locale={l}
              data={movements}
              today={accountToday(account.timezone)}
              canEdit={canEdit}
              currencies={[...FX_CURRENCIES]}
              statementHref={tools.statement}
              exportHref={appPath(l, "/finance/export")}
              labels={{
                thisMonth: nameOf(movements.currentMonth, { month: "long" }),
                lastMonth: nameOf(shiftMonth(movements.currentMonth, -1), { month: "long" }),
                year: movements.currentMonth.slice(0, 4),
                periodName: movements.period.kind === "month" ? nameOf(movements.period.value, { month: "long", year: "numeric" }) : movements.period.value,
                monthOptions: movements.months.map((ym) => ({ value: ym, label: `${nameOf(ym, { month: "short" })} ${ym.slice(0, 4)}` })),
                // "12 NOV": day number + short month name (pt-PT would print "12/11" for day+month together).
                days: Object.fromEntries(
                  [...new Set(movements.rows.map((r) => r.date))].map((d) => {
                    const at = new Date(`${d}T12:00:00Z`);
                    const day = new Intl.DateTimeFormat(intlLocale(l), { day: "numeric", timeZone: "UTC" }).format(at);
                    return [d, `${day} ${nameOf(d.slice(0, 7), { month: "short" })}`.toUpperCase()];
                  }),
                ),
              }}
            />
          ) : tab === "platforms" && platforms ? (
            <MoneyPlatformsView
              c={MONEY_PLATFORMS_COPY[l]}
              pc={PLATFORMS_COPY[l]}
              wc={WORK_COPY[l]}
              locale={l}
              data={platforms}
              monthName={nameOf(platforms.month, { month: "long" })}
              today={accountToday(account.timezone)}
              canEdit={canEdit}
              currencies={[...FX_CURRENCIES]}
              payoutsHref={tools.payouts}
            />
          ) : null)}
      </MoneyPage>
    );
  }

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
  return (
    <>
      <Link className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline" href={appPath(l, "/finance/statement")}>
        {STATEMENT_COPY[l].title}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
      <FinanceSection account={account} l={l} canEdit={ent.can("finance", "edit")} m={m} add={add} openWork={openWork} goalParam={goalParam} />
    </>
  );
}
