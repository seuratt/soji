import { REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { accountMonth, accountYear } from "@/lib/app/periods";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { REPORT_COPY } from "@/lib/app/copy-report";
import { loadAnnualReport } from "@/lib/app/annual-report";
import { formatMoney, intlLocale } from "@/lib/app/money";
import { fmtHours, fmtPercent } from "@/lib/app/format";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";
import { ReportScreen } from "@/components/app/v2/screens/money-tools/report-screen";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: REPORT_COPY[appLocale((await params).locale)].title };
}

/** Annual income report (spec 2026-11-18 §5). Read-only accounts keep access to their own numbers. */
export default async function ReportPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ y?: string }> }) {
  const l = appLocale((await params).locale);
  const c = REPORT_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const sp = await searchParams;
  const back = { href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back };
  const hrefsFor = (yy: number) => ({ base: appPath(l, "/report"), csv: `${appPath(l, "/report/csv")}?y=${yy}`, pdf: `${appPath(l, "/report/pdf")}?y=${yy}`, year: appPath(l, "/year") });
  if (!ent.can("finance", "view")) {
    return <ReportScreen c={c} v={TOOLS_V2_COPY[l]} view={null} back={back} hrefs={hrefsFor(accountYear(account.timezone))} yearLabel={APP_COPY[l].nav.year} locked />;
  }
  const thisYear = accountYear(account.timezone);
  const { y } = sp;
  // APP-532 B QA M2: a year outside the ones offered (last year, this year) goes to the nearest offered one, so a tab is selected.
  const asked = y && /^\d{4}$/.test(y) ? Number(y) : thisYear;
  const year = Math.min(thisYear, Math.max(thisYear - 1, asked));
  const r = await loadAnnualReport(account, year);
  const m = (cents: number) => formatMoney(cents, r.base, l);
  const monthFmt = new Intl.DateTimeFormat(intlLocale(l), { month: "long", timeZone: "UTC" });
  const hours = Math.round(r.minutes / 6) / 10;
  const shortFmt = new Intl.DateTimeFormat(intlLocale(l), { month: "short", timeZone: "UTC" });
  const currentMonth = year === thisYear ? accountMonth(account.timezone) : null;
  return (
    <ReportScreen
      c={c}
      v={TOOLS_V2_COPY[l]}
      back={back}
      hrefs={hrefsFor(year)}
      yearLabel={APP_COPY[l].nav.year}
      locked={false}
      view={{
        year,
        years: [thisYear - 1, thisYear],
        paid: m(r.paidCents),
        pending: r.pendingCents ? m(r.pendingCents) : null,
        expenses: m(r.expensesCents),
        net: m(r.netCents),
        hours: new Intl.NumberFormat(intlLocale(l), { maximumFractionDigits: 1 }).format(hours),
        aside: r.asideCents != null ? `${c.aside.replace("{pct}", fmtPercent(r.asidePercent ?? 0, l))}: ${m(r.asideCents)}` : null,
        empty: r.paidCents === 0 && r.expensesCents === 0,
        platforms: r.platforms.map((p) => ({
          key: p.platform,
          name: p.platform,
          paid: m(p.paidCents),
          perHour: p.perHourCents == null ? null : m(p.perHourCents),
          perHourTitle: p.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[l] ?? REAL_HOURLY_MISSING_FX.en) : undefined,
          hours: p.minutes > 0 ? fmtHours(p.minutes, l) : null,
        })),
        months: r.months.map((x) => {
          const d = new Date(`${x.month}-15T12:00:00Z`);
          return { key: x.month, label: monthFmt.format(d), short: shortFmt.format(d).replace(".", ""), cents: x.paidCents, text: m(x.paidCents), current: x.month === currentMonth };
        }),
        currencies: r.currencies.length ? r.currencies.map((x) => formatMoney(x.cents, x.currency, l)).join(" · ") : null,
        note: c.note.replace("{base}", r.base),
      }}
    />
  );
}
