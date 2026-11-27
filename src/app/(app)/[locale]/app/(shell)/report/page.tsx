import { REAL_HOURLY_MISSING_FX } from "@/lib/app/money";
import { accountYear } from "@/lib/app/periods";
import Link from "next/link";
import { FileDown } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { REPORT_COPY } from "@/lib/app/copy-report";
import { loadAnnualReport } from "@/lib/app/annual-report";
import { formatMoney, intlLocale } from "@/lib/app/money";
import { CardShell } from "@/components/app/card-shell";
import { KpiTile } from "@/components/app/kpi-tile";
import { LockedPreview } from "@/components/app/states";
import { Button } from "@/components/ui/button";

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
  if (!ent.can("finance", "view")) {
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
  const { y } = await searchParams;
  const year = y && /^\d{4}$/.test(y) && Number(y) >= 2020 && Number(y) <= thisYear ? Number(y) : thisYear;
  const r = await loadAnnualReport(account, year);
  const m = (cents: number) => formatMoney(cents, r.base, l);
  const monthFmt = new Intl.DateTimeFormat(intlLocale(l), { month: "long", timeZone: "UTC" });
  const hours = Math.round(r.minutes / 6) / 10;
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
        <KpiTile label={c.hours} value={String(hours)} caption={r.asideCents != null ? `${c.aside.replace("{pct}", String(r.asidePercent))}: ${m(r.asideCents)}` : undefined} />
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
