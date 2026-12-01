import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { STATEMENT_COPY } from "@/lib/app/copy-statement";
import { explainedDifference, groupSchema, statementTotals } from "@/lib/app/statement";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";
import { StatementScreen, type StatementView } from "@/components/app/v2/screens/money-tools/statement-screen";
import { fmtDate } from "@/lib/app/format";
import { accountToday } from "@/lib/app/date-guards";

// APP-532 B QA M4: the tab title says which page this is.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: STATEMENT_COPY[appLocale((await params).locale)].title };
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
    // APP-532 B: a paid tool on the free plan shows the single upsell instead of bouncing to Dinheiro (R4).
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
  // APP-532 B: Conferência mensal v2.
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
  if (!g) {
    return <StatementScreen c={c} v={TOOLS_V2_COPY[l]} back={v2Back} base={base} view={{ query: v2Query, periods: periodRows, detail: null, write: ent.can("finance", "edit"), locale: l, today: accountToday(account.timezone) }} />;
  }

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
  const editable = ent.can("finance", "edit");
  const monthCash = entries.filter((e) => e.currency === g.currency && e.date >= first && e.date < end);
  const unassigned = entries.filter((e) => !e.earningPeriod && e.currency === g.currency);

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
