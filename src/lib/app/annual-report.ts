import { appDb } from "@/lib/app/db";
import { hourlyKey, hourlyPlatform, realHourly } from "./money";
import { yearRange } from "./periods";

/**
 * Annual income report (spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md §5): totals by platform and by month in the
 * finance currency (ECB rate frozen when each entry was saved), original currencies, hours, real per-hour and expenses, plus
 * what the active tax-vault set says to put aside. Pure `aggregate` + a loader.
 */
export type ReportEntry = { date: string; kind: "INCOME" | "EXPENSE"; status: "PAID" | "PENDING"; platform: string | null; amountCents: number; currency: string; baseCents: number | null; hours?: number | null; workId?: string | null };
export type ReportSession = { platform: string; minutes: number };

export type AnnualReport = {
  year: number;
  base: string;
  paidCents: number;
  pendingCents: number;
  expensesCents: number;
  netCents: number;
  minutes: number;
  months: { month: string; paidCents: number; expensesCents: number }[];
  platforms: { platform: string; paidCents: number; minutes: number; perHourCents: number | null; perHourReason: string | null }[];
  currencies: { currency: string; cents: number }[];
  asidePercent: number | null;
  asideCents: number | null;
};

export function aggregate(year: number, base: string, entries: ReportEntry[], sessions: ReportSession[], asidePercent: number | null, workCompany: Map<string, string> = new Map()): AnnualReport {
  const inYear = entries.filter((e) => e.date.startsWith(`${year}-`));
  const paid = inYear.filter((e) => e.kind === "INCOME" && e.status === "PAID");
  const b = (e: ReportEntry) => e.baseCents ?? 0;
  const sum = (xs: ReportEntry[]) => xs.reduce((s, e) => s + b(e), 0);
  const paidCents = sum(paid);
  const expensesCents = sum(inYear.filter((e) => e.kind === "EXPENSE"));
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { month: m, paidCents: sum(paid.filter((e) => e.date.startsWith(m))), expensesCents: sum(inYear.filter((e) => e.kind === "EXPENSE" && e.date.startsWith(m))) };
  });
  // APP-524: the same platform resolution (work → company) and key normalisation as Finanças and Plataformas.
  const platformOf = (e: ReportEntry) => hourlyPlatform(e, workCompany);
  const names = new Map<string, string>();
  const name = (n: string | null) => {
    const k = n ? hourlyKey(n) : "";
    if (k && !names.has(k)) names.set(k, n!.trim());
  };
  for (const e of paid) name(platformOf(e));
  for (const s of sessions) name(s.platform);
  // APP-524: the shared €/h rule (paid ÷ logged hours of the year, ≥ 30 min; entry hours only when none were logged).
  const hourly = realHourly({ payments: paid.map((e) => ({ platform: platformOf(e), status: "PAID", baseCents: e.baseCents, hours: e.hours ?? null })), sessions });
  const platforms = [...names.entries()]
    .map(([key, platform]) => {
      const p = sum(paid.filter((e) => { const n = platformOf(e); return n != null && hourlyKey(n) === key; }));
      const h = hourly.get(key);
      return { platform, paidCents: p, minutes: h?.minutes ?? 0, perHourCents: h?.perHourCents ?? null, perHourReason: h?.reason ?? null };
    })
    .sort((a, b2) => b2.paidCents - a.paidCents);
  const byCur = new Map<string, number>();
  for (const e of paid) byCur.set(e.currency, (byCur.get(e.currency) ?? 0) + e.amountCents);
  return {
    year,
    base,
    paidCents,
    pendingCents: sum(inYear.filter((e) => e.kind === "INCOME" && e.status === "PENDING")),
    expensesCents,
    netCents: paidCents - expensesCents,
    minutes: sessions.reduce((s, x) => s + x.minutes, 0),
    months,
    platforms,
    currencies: [...byCur.entries()].map(([currency, cents]) => ({ currency, cents })).sort((a, b2) => b2.cents - a.cents),
    asidePercent,
    asideCents: asidePercent == null ? null : Math.round((paidCents * asidePercent) / 100),
  };
}

export async function loadAnnualReport(account: { id: string; financeCurrency: string }, year: number): Promise<AnnualReport> {
  const { from, to } = yearRange(year);
  const [entries, sessions, vault, works] = await Promise.all([
    appDb().finEntry.findMany({ where: { accountId: account.id, date: { gte: from, lt: to } }, orderBy: { date: "asc" } }),
    appDb().proSession.findMany({ where: { accountId: account.id, date: { gte: from, lt: to } }, select: { platform: true, minutes: true } }),
    appDb().taxProfile.findFirst({ where: { accountId: account.id, active: true } }),
    appDb().proWork.findMany({ where: { accountId: account.id }, select: { id: true, company: true } }),
  ]);
  const lines = vault && Array.isArray(vault.lines) ? (vault.lines as { percent: number }[]) : null;
  return aggregate(
    year,
    account.financeCurrency,
    entries.map((e) => ({ date: e.date.toISOString().slice(0, 10), kind: e.kind as ReportEntry["kind"], status: e.status as ReportEntry["status"], platform: e.platform, amountCents: e.amountCents, currency: e.currency, baseCents: e.baseCurrency === account.financeCurrency ? e.amountBaseCents : null, hours: e.hours == null ? null : Number(e.hours), workId: e.workId })),
    sessions,
    lines ? Math.round(lines.reduce((s, l) => s + (Number(l.percent) || 0), 0) * 10) / 10 : null,
    new Map(works.filter((w) => w.company).map((w) => [w.id, w.company!])),
  );
}
