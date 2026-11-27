import { REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { accountMonth, accountYear } from "@/lib/app/periods";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { REPORT_COPY } from "@/lib/app/copy-report";
import { loadAnnualReport } from "@/lib/app/annual-report";
import { formatMoney, intlLocale } from "@/lib/app/money";
import { fmtHours, fmtPercent } from "@/lib/app/format";
import { CardShell } from "@/components/app/card-shell";
import { KpiTile } from "@/components/app/kpi-tile";
import { LockedPreview } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams } from "@/lib/app/v2-redirects";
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
  const v2 = (await currentUiVersion()) === "v2" && pageReady("report", toSearchParams(sp));
  const back = { href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back };
  const hrefsFor = (yy: number) => ({ base: appPath(l, "/report"), csv: `${appPath(l, "/report/csv")}?y=${yy}`, pdf: `${appPath(l, "/report/pdf")}?y=${yy}`, year: appPath(l, "/year") });
  if (!ent.can("finance", "view")) {
    if (v2) return <ReportScreen c={c} v={TOOLS_V2_COPY[l]} view={null} back={back} hrefs={hrefsFor(accountYear(account.timezone))} yearLabel={APP_COPY[l].nav.year} locked />;
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <LockedPreview title={c.title} body={c.intro} cta="SOJI Pro" href={appPath(l, "/billing")}>
          <div className="h-32 rounded-xl border bg-card" />
        </LockedPreview>
      </div>
    );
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
  if (v2) {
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
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {c.title} {year}
          </h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <nav aria-label={c.year} className="flex gap-1">
            {[thisYear - 1, thisYear].map((x) => (
              <Button key={x} asChild size="sm" variant={x === year ? "secondary" : "ghost"}>
                <Link href={`${appPath(l, "/report")}?y=${x}`}>{x}</Link>
              </Button>
            ))}
          </nav>
          <Button asChild variant="ghost" size="sm">
            <Link href={appPath(l, "/year")}>{APP_COPY[l].nav.year}</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`${appPath(l, "/report/csv")}?y=${year}`}>
              <FileDown /> {c.csv}
            </a>
          </Button>
          <Button asChild size="sm" className="bg-brand-button text-white hover:bg-brand-button/90">
            <a href={`${appPath(l, "/report/pdf")}?y=${year}`}>
              <FileDown /> {c.pdf}
            </a>
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiTile label={c.paid} value={m(r.paidCents)} caption={r.pendingCents ? `${c.pending}: ${m(r.pendingCents)}` : undefined} />
        <KpiTile label={c.expenses} value={m(r.expensesCents)} />
        <KpiTile label={c.net} value={m(r.netCents)} />
        <KpiTile label={c.hours} value={String(hours)} caption={r.asideCents != null ? `${c.aside.replace("{pct}", fmtPercent(r.asidePercent ?? 0, l))}: ${m(r.asideCents)}` : undefined} />
      </div>
      {r.paidCents === 0 && r.expensesCents === 0 ? (
        <p className="rounded-xl border border-dashed bg-card px-4 py-8 text-center text-sm text-muted-foreground">{c.none}</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CardShell title={c.byPlatform} bodyClassName="p-0">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-2 font-medium">{c.platform}</th>
                  <th className="px-3 py-2 text-right font-medium">{c.amount}</th>
                  <th className="px-5 py-2 text-right font-medium">{c.perHour}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {r.platforms.map((p) => (
                  <tr key={p.platform}>
                    <td className="px-5 py-2.5">{p.platform}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{m(p.paidCents)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums" title={p.perHourReason === "missing_fx" ? (REAL_HOURLY_MISSING_FX[l] ?? REAL_HOURLY_MISSING_FX.en) : undefined}>{p.perHourCents == null ? "—" : m(p.perHourCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {r.currencies.length > 0 && (
              <p className="border-t px-5 py-3 text-xs text-muted-foreground">
                {c.currencies}: {r.currencies.map((x) => formatMoney(x.cents, x.currency, l)).join(" · ")}
              </p>
            )}
          </CardShell>
          <CardShell title={c.byMonth} bodyClassName="p-0">
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {r.months.map((x) => (
                  <tr key={x.month}>
                    <td className="px-5 py-2 capitalize">{monthFmt.format(new Date(`${x.month}-15T12:00:00Z`))}</td>
                    <td className="px-5 py-2 text-right tabular-nums">{x.paidCents ? m(x.paidCents) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardShell>
        </div>
      )}
      <p className="text-xs text-muted-foreground">{c.note.replace("{base}", r.base)}</p>
    </div>
  );
}
