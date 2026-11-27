import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, Clock, History, Scale } from "lucide-react";
import { redirect } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { StatementPaste } from "@/components/app/statement-paste";
import { CardShell } from "@/components/app/card-shell";
import { Pill } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { explainedDifference, groupSchema, statementTotals } from "@/lib/app/statement";
import { changeStatement } from "@/app/actions/app-statements";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams } from "@/lib/app/v2-redirects";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";
import { StatementScreen, type StatementView } from "@/components/app/v2/screens/money-tools/statement-screen";
import { fmtDate } from "@/lib/app/format";
import { accountToday } from "@/lib/app/date-guards";

const BRAND = "bg-brand-button text-white hover:bg-brand-button/90";
const FIELD = "h-10 bg-card";
const NOTE = "flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0";

// APP-532 B QA M4: the tab title says which page this is.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: STATEMENT_COPY[appLocale((await params).locale)].title };
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 truncate tabular-nums ${strong ? "text-xl font-semibold" : "text-lg font-medium"}`}>{value}</p>
    </div>
  );
}

export default async function StatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ platform?: string; currency?: string; period?: string }>;
}) {
  const l = appLocale((await params).locale),
    q = await searchParams,
    c = STATEMENT_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null; // the shell layout already redirects to login
  if (!ent.can("finance", "view")) {
    // APP-532 B: in v2 a paid tool on the free plan shows the single upsell instead of bouncing to Dinheiro (R4).
    if ((await currentUiVersion()) === "v2" && pageReady("statement", toSearchParams(q))) {
      return (
        <StatementScreen
          c={c}
          v={TOOLS_V2_COPY[l]}
          back={{ href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back }}
          base={appPath(l, "/finance/statement")}
          view={{ query: { platform: "", period: "", currency: "" }, periods: [], detail: null, write: false, locale: l, today: accountToday(account.timezone) }}
          locked
        />
      );
    }
    redirect(appPath(l, "/finance"));
  }
  const group = groupSchema.safeParse(q);
  const accountId = account.id;
  const statements = await appDb().finStatement.findMany({ where: { accountId }, orderBy: { period: "desc" } });
  const grouped = await appDb().finEntry.groupBy({
    by: ["platform", "currency", "earningPeriod"],
    where: { accountId, kind: "INCOME", status: "PAID", earningPeriod: { not: null } },
    _sum: { amountCents: true },
  });
  const latestCash = (history: unknown) =>
    Array.isArray(history)
      ? history
          .slice()
          .reverse()
          .find((h) => h?.mode === "close")?.totals?.received
      : null;
  const base = appPath(l, "/finance/statement");
  const g = group.success ? group.data : null;
  // APP-532 B: Conferência mensal v2 for v2 accounts (same queries, maths and server action as below).
  const v2 = (await currentUiVersion()) === "v2" && pageReady("statement", toSearchParams(q));
  const periodRows: StatementView["periods"] = statements.map((s) => {
    const received = s.closedAt
      ? Number(latestCash(s.history) ?? 0)
      : (grouped.find((r) => r.platform === s.platform && r.currency === s.currency && r.earningPeriod === s.period)?._sum.amountCents ?? 0);
    const diff = s.expectedCents - received;
    const explained = explainedDifference(s.history, diff);
    const money = (n: number) => new Intl.NumberFormat(l, { style: "currency", currency: s.currency }).format(n / 100);
    return {
      key: s.id,
      href: base + "?" + new URLSearchParams({ platform: s.platform, period: s.period, currency: s.currency }),
      title: `${s.platform} · ${s.period}`,
      meta: [`${c.expected} ${money(s.expectedCents)}`, `${c.received} ${money(received)}`, `${c.explained} ${money(explained)}`],
      outstanding: money(diff - explained),
      closed: !!s.closedAt,
      current: !!g && g.platform === s.platform && g.period === s.period && g.currency === s.currency,
    };
  });
  const v2Back = { href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back };
  const v2Query = { platform: q.platform ?? "", period: q.period ?? new Date().toISOString().slice(0, 7), currency: q.currency ?? account.financeCurrency };
  if (v2 && !g) {
    return <StatementScreen c={c} v={TOOLS_V2_COPY[l]} back={v2Back} base={base} view={{ query: v2Query, periods: periodRows, detail: null, write: ent.can("finance", "edit"), locale: l, today: accountToday(account.timezone) }} />;
  }

  const header = (
    <>
      <Link className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground" href={appPath(l, "/finance")}>
        <ArrowLeft className="size-4" aria-hidden />
        {c.finance}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>
      <CardShell title={c.review} icon={<Scale />}>
        <form className="grid gap-3 sm:grid-cols-[1fr_10rem_6rem_auto] sm:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor="st-platform">{c.platform}</Label>
            <Input id="st-platform" required className={FIELD} name="platform" maxLength={80} defaultValue={q.platform} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="st-period">{c.period}</Label>
            <Input id="st-period" required className={FIELD} type="month" name="period" defaultValue={q.period ?? new Date().toISOString().slice(0, 7)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="st-currency">{c.currency}</Label>
            <Input
              id="st-currency"
              required
              className={`${FIELD} uppercase`}
              pattern="[A-Z]{3}"
              maxLength={3}
              name="currency"
              defaultValue={q.currency ?? account.financeCurrency}
            />
          </div>
          <Button className={`h-10 ${BRAND}`}>{c.review}</Button>
        </form>
      </CardShell>
    </>
  );

  const periods = (
    <CardShell title={c.periods} action={statements.length ? <Pill>{statements.length}</Pill> : undefined} bodyClassName="p-0">
      {statements.length ? (
        <ul>
          {statements.map((s) => {
            const received = s.closedAt
              ? Number(latestCash(s.history) ?? 0)
              : (grouped.find((r) => r.platform === s.platform && r.currency === s.currency && r.earningPeriod === s.period)?._sum.amountCents ?? 0);
            const diff = s.expectedCents - received;
            const explained = explainedDifference(s.history, diff);
            const money = (n: number) => new Intl.NumberFormat(l, { style: "currency", currency: s.currency }).format(n / 100);
            const current = g && g.platform === s.platform && g.period === s.period && g.currency === s.currency;
            return (
              <li key={s.id} className="border-b last:border-0">
                <Link
                  aria-current={current ? "page" : undefined}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm hover:bg-muted aria-[current=page]:bg-brand-soft"
                  href={base + "?" + new URLSearchParams({ platform: s.platform, period: s.period, currency: s.currency })}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {s.platform} · <span className="tabular-nums">{s.period}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      {c.expected} {money(s.expectedCents)} · {c.received} {money(received)} · {c.explained} {money(explained)}
                    </span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="block text-xs text-muted-foreground">{c.outstanding}</span>
                    <span className="font-medium">{money(diff - explained)}</span>
                  </span>
                  <Pill tone={s.closedAt ? "success" : "neutral"}>{s.closedAt ? c.closed : c.open}</Pill>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted-foreground">{c.noPeriods}</p>
      )}
    </CardShell>
  );

  const paste = <StatementPaste locale={l} signedIn write={ent.can("finance", "edit")} />;

  if (!g)
    return (
      <div className="flex max-w-4xl flex-col gap-4">
        {header}
        {periods}
        {paste}
      </div>
    );

  const first = new Date(g.period + "-01T00:00:00Z"),
    end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const [s, entries, hours] = await Promise.all([
    appDb().finStatement.findUnique({ where: { accountId_period_platform_currency: { accountId, ...g } } }),
    appDb().finEntry.findMany({ where: { accountId, platform: g.platform, kind: "INCOME", status: "PAID" }, orderBy: { date: "asc" } }),
    appDb().proSession.findMany({ where: { accountId, platform: g.platform, date: { gte: first, lt: end } }, orderBy: { date: "asc" } }),
  ]);
  const liveReceipts = entries.filter((e) => e.currency === g.currency && e.earningPeriod === g.period);
  const liveSessions = hours.filter((h) => h.importCurrency === g.currency);
  type ClosedRow = {
    receipts: { id: string; date: string; amountCents: number; importOrigin?: string | null }[];
    sessions: { id: string; date: string; minutes: number; timeKind: string | null }[];
  };
  const history = Array.isArray(s?.history) ? s.history : [];
  const snapshot = s?.closedAt
    ? (history
        .slice()
        .reverse()
        .find((h) => h && typeof h === "object" && !Array.isArray(h) && h.mode === "close") as ClosedRow | undefined)
    : undefined;
  const receipts = snapshot ? snapshot.receipts.map((e) => ({ ...e, date: new Date(e.date), importOrigin: e.importOrigin ?? null })) : liveReceipts;
  const sessions = snapshot ? snapshot.sessions.map((h) => ({ ...h, date: new Date(h.date) })) : liveSessions;
  const totals = statementTotals(s?.expectedCents ?? 0, receipts, sessions);
  const explained = explainedDifference(s?.history, totals.difference);
  const fmt = (v: number) => new Intl.NumberFormat(l, { style: "currency", currency: g.currency }).format(v / 100);
  // APP-527: the locale goes with the form so typed amounts are read the way this page writes them.
  const hidden = [...Object.entries(g).map(([k, v]) => <input type="hidden" key={k} name={k} value={v} />), <input type="hidden" key="locale" name="locale" value={l} />];
  const editable = ent.can("finance", "edit");
  const monthCash = entries.filter((e) => e.currency === g.currency && e.date >= first && e.date < end);
  const unassigned = entries.filter((e) => !e.earningPeriod && e.currency === g.currency);
  const day = (d: Date) => d.toISOString().slice(0, 10);

  if (v2) {
    const listDay = (d: Date) => fmtDate(d, "list", l, { timeZone: "UTC" });
    const hrs = (min: number) => new Intl.NumberFormat(l, { maximumFractionDigits: 2 }).format(min / 60);
    const view: StatementView = {
      query: v2Query,
      periods: periodRows,
      write: editable,
      locale: l,
      today: accountToday(account.timezone),
      detail: {
        title: `${g.platform} · ${g.period}`,
        currency: g.currency,
        exists: !!s,
        closed: !!s?.closedAt,
        stats: {
          expected: s ? fmt(s.expectedCents) : "—",
          received: fmt(totals.received),
          difference: s ? fmt(totals.difference) : "—",
          explained: fmt(explained),
          outstanding: s ? fmt(totals.difference - explained) : "—",
        },
        execution: `${hrs(totals.execution)} h · ${totals.executionRate === null ? "—" : fmt(totals.executionRate) + "/h"}`,
        total: `${hrs(totals.minutes)} h · ${totals.totalRate === null ? "—" : fmt(totals.totalRate) + "/h"}`,
        coverageWarn: !totals.minutes || hours.some((h) => !h.importCurrency),
        otherCurrencyWarn: entries.some((e) => e.currency !== g.currency),
        explanation: s?.explanation ?? null,
        form: editable && !s?.closedAt ? { expected: s ? new Intl.NumberFormat(l, { useGrouping: false, maximumFractionDigits: 2 }).format(s.expectedCents / 100) : "", explained: new Intl.NumberFormat(l, { useGrouping: false, maximumFractionDigits: 2 }).format(explained / 100), explanation: s?.explanation ?? "" } : null,
        unassigned: editable && s && !s.closedAt ? unassigned.map((e) => ({ id: e.id, text: `${listDay(e.date)} · ${fmt(e.amountCents)}` })) : null,
        reminder: !!(editable && s && !s.closedAt),
        closeMode: editable && s ? (s.closedAt ? "reopen" : "close") : null,
        hidden: { ...g, locale: l },
        linked: [
          ...sessions.map((h) => ({ id: `s${h.id}`, date: listDay(h.date), text: `${h.minutes} min`, sub: h.timeKind ?? "" })),
          ...receipts.map((e) => ({ id: `r${e.id}`, date: listDay(e.date), text: fmt(e.amountCents), sub: e.importOrigin ?? c.existing })),
        ],
        cash: { total: fmt(monthCash.reduce((n, e) => n + e.amountCents, 0)), rows: monthCash.map((e) => ({ id: e.id, date: listDay(e.date), text: fmt(e.amountCents) })) },
        history: (Array.isArray(s?.history) ? s.history : []).flatMap((h, i) => {
          if (!h || typeof h !== "object" || Array.isArray(h)) return [];
          const action = h.mode === "close" ? c.hClose : h.mode === "reopen" ? c.hReopen : c.hAdjust;
          return [{ key: String(i), action, at: `${String(h.at).replace("T", " ").slice(0, 16)} UTC`, who: account.name }];
        }),
      },
    };
    return <StatementScreen c={c} v={TOOLS_V2_COPY[l]} back={v2Back} base={base} view={view} />;
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      {header}

      <CardShell
        title={`${g.platform} · ${g.period}`}
        subtitle={g.currency}
        action={s ? <Pill tone={s.closedAt ? "success" : "neutral"}>{s.closedAt ? c.closed : c.open}</Pill> : undefined}
      >
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            <Stat label={c.expected} value={s ? fmt(s.expectedCents) : "—"} />
            <Stat label={c.received} value={fmt(totals.received)} />
            <Stat label={c.difference} value={s ? fmt(totals.difference) : "—"} />
            <Stat label={c.explained} value={fmt(explained)} />
            <Stat label={c.outstanding} value={s ? fmt(totals.difference - explained) : "—"} strong />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-lg bg-muted px-4 py-3 text-sm">
              <Clock className="size-4 text-muted-foreground" aria-hidden />
              <span className="flex-1">{c.execution}</span>
              <span className="tabular-nums">
                {totals.execution / 60} h · {totals.executionRate === null ? "—" : fmt(totals.executionRate) + "/h"}
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-muted px-4 py-3 text-sm">
              <Clock className="size-4 text-muted-foreground" aria-hidden />
              <span className="flex-1">{c.totalTime}</span>
              <span className="tabular-nums">
                {totals.minutes / 60} h · {totals.totalRate === null ? "—" : fmt(totals.totalRate) + "/h"}
              </span>
            </div>
          </div>
          {(!totals.minutes || hours.some((h) => !h.importCurrency)) && (
            <p className={NOTE}>
              <AlertTriangle aria-hidden />
              {c.coverage}
            </p>
          )}
          {entries.some((e) => e.currency !== g.currency) && (
            <p className={NOTE}>
              <AlertTriangle aria-hidden />
              {c.otherCurrency}
            </p>
          )}
          {s?.explanation && <p className="rounded-lg border bg-card-header px-4 py-3 text-sm">{s.explanation}</p>}
        </div>
      </CardShell>

      {editable && !s?.closedAt && (
        <CardShell title={c.save}>
          <form action={changeStatement} className="grid gap-3 sm:grid-cols-2">
            {hidden}
            <div className="grid gap-1.5">
              <Label htmlFor="st-expected">{c.expected}</Label>
              <Input id="st-expected" className={`${FIELD} tabular-nums`} required name="expected" inputMode="decimal" defaultValue={s ? s.expectedCents / 100 : ""} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="st-explained">{c.confirmedExplained}</Label>
              <Input id="st-explained" className={`${FIELD} tabular-nums`} inputMode="decimal" name="explained" defaultValue={explained / 100} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="st-explanation">{c.explanation}</Label>
              <Input id="st-explanation" className={FIELD} name="explanation" maxLength={300} defaultValue={s?.explanation ?? ""} />
            </div>
            <Button variant="outline" className="justify-self-start" name="mode" value="save">
              {c.save}
            </Button>
          </form>
        </CardShell>
      )}

      {editable && s && !s.closedAt && (
        <div className="grid gap-4 md:grid-cols-2">
          {unassigned.length > 0 && (
            <CardShell title={c.unassigned} action={<Pill>{unassigned.length}</Pill>} bodyClassName="p-0">
              <ul>
                {unassigned.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 border-b px-5 py-3 text-sm last:border-0">
                    <span className="flex-1 tabular-nums">
                      {day(e.date)} · {fmt(e.amountCents)}
                    </span>
                    <form action={changeStatement}>
                      {hidden}
                      <input type="hidden" name="entry" value={e.id} />
                      <Button size="sm" variant="outline" name="mode" value="assign">
                        {c.associate}
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </CardShell>
          )}
          <CardShell title={c.createReminder}>
            <form action={changeStatement} className="flex flex-wrap items-end gap-2">
              {hidden}
              <div className="grid gap-1.5">
                <Label htmlFor="st-remind">{c.reminder}</Label>
                <Input id="st-remind" className={FIELD} type="date" name="date" required />
              </div>
              <Button variant="outline" className="h-10" name="mode" value="remind">
                {c.createReminder}
              </Button>
            </form>
          </CardShell>
        </div>
      )}

      {editable && s && (
        <form action={changeStatement}>
          {hidden}
          <Button className={s.closedAt ? undefined : BRAND} variant={s.closedAt ? "outline" : "default"} name="mode" value={s.closedAt ? "reopen" : "close"}>
            {s.closedAt ? c.reopen : c.close}
          </Button>
        </form>
      )}

      <CardShell title={c.linked} bodyClassName="p-0">
        <details className="group">
          <summary className="cursor-pointer px-5 py-3 text-sm text-brand hover:underline">
            {sessions.length + receipts.length} · {c.linked}
          </summary>
          <ul className="border-t">
            {sessions.map((h) => (
              <li key={h.id} className="flex gap-3 border-b px-5 py-2.5 text-sm tabular-nums last:border-0">
                <span className="w-24 text-muted-foreground">{day(h.date)}</span>
                <span className="flex-1">{h.minutes} min</span>
                <span className="text-muted-foreground">{h.timeKind}</span>
              </li>
            ))}
            {receipts.map((e) => (
              <li key={e.id} className="flex gap-3 border-b px-5 py-2.5 text-sm tabular-nums last:border-0">
                <span className="w-24 text-muted-foreground">{day(e.date)}</span>
                <span className="flex-1">{fmt(e.amountCents)}</span>
                <span className="text-muted-foreground">{e.importOrigin ?? c.existing}</span>
              </li>
            ))}
          </ul>
        </details>
      </CardShell>

      <CardShell title={c.cash} action={<span className="text-sm font-medium tabular-nums">{fmt(monthCash.reduce((n, e) => n + e.amountCents, 0))}</span>} bodyClassName="p-0">
        {monthCash.length ? (
          <ul>
            {monthCash.map((e) => (
              <li key={e.id} className="flex gap-3 border-b px-5 py-2.5 text-sm tabular-nums last:border-0">
                <span className="w-24 text-muted-foreground">{day(e.date)}</span>
                <span>{fmt(e.amountCents)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-muted-foreground">—</p>
        )}
      </CardShell>

      {s && Array.isArray(s.history) && s.history.length > 0 && (
        <CardShell title={c.history} icon={<History />} bodyClassName="p-0">
          <ul>
            {s.history.map((h, i) => {
              if (!h || typeof h !== "object" || Array.isArray(h)) return null;
              const action = h.mode === "close" ? c.hClose : h.mode === "reopen" ? c.hReopen : c.hAdjust;
              return (
                <li key={i} className="flex gap-3 border-b px-5 py-2.5 text-sm last:border-0">
                  <span className="w-28 font-medium">{action}</span>
                  <span className="flex-1 text-muted-foreground tabular-nums">{String(h.at).replace("T", " ").slice(0, 19)} UTC</span>
                  <span className="text-muted-foreground">{account.name}</span>
                </li>
              );
            })}
          </ul>
        </CardShell>
      )}

      {periods}
      {paste}
    </div>
  );
}
