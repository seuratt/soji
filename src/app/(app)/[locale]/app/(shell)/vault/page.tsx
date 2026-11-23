import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { VAULT_COPY } from "@/lib/app/copy-vault";
import { todayIn } from "@/lib/app/calendar";
import { intlLocale } from "@/lib/app/money";
import { COUNTRIES } from "@/lib/tax/countries";
import { VaultBoard, type TaxProfileRow } from "@/components/app/vault-board";
import { LockedPreview } from "@/components/app/states";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: VAULT_COPY[appLocale((await params).locale)].title };
}

const DEFAULT_COUNTRY: Record<string, string> = { en: "US", pt: "PT", es: "ES" };

/** Tax vault (spec 2026-11-18 §4). Same access as finance. Amounts are paid income in the account's finance currency. */
export default async function VaultPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = VAULT_COPY[l];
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
  const today = todayIn(account.timezone, new Date());
  const yearStart = new Date(`${today.slice(0, 4)}-01-01T00:00:00Z`);
  const [rows, entries] = await Promise.all([
    appDb().taxProfile.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "asc" } }),
    appDb().finEntry.findMany({ where: { accountId: account.id, kind: "INCOME", status: "PAID", date: { gte: yearStart }, baseCurrency: account.financeCurrency }, orderBy: { date: "desc" } }),
  ]);
  const month = today.slice(0, 7);
  const inMonth = entries.filter((e) => e.date.toISOString().slice(0, 7) === month);
  const sum = (xs: typeof entries) => xs.reduce((s, e) => s + (e.amountBaseCents ?? 0), 0);
  const profiles: TaxProfileRow[] = rows.map((p) => ({ id: p.id, name: p.name, country: p.country, active: p.active, lines: Array.isArray(p.lines) ? (p.lines as { name: string; percent: number }[]) : [] }));
  const names = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const countries = COUNTRIES.map((x) => ({ code: x.code, label: names.of(x.code) ?? x.code })).sort((a, b) => a.label.localeCompare(b.label, intlLocale(l)));
  const dateFmt = new Intl.DateTimeFormat(intlLocale(l), { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <VaultBoard
      c={c}
      locale={l}
      base={account.financeCurrency}
      profiles={profiles}
      monthCents={sum(inMonth)}
      yearCents={sum(entries)}
      payments={inMonth.slice(0, 30).map((e) => ({ id: e.id, date: dateFmt.format(e.date), label: [e.platform, e.project].filter(Boolean).join(" · ") || "—", cents: e.amountBaseCents ?? 0 }))}
      countries={countries}
      defaultCountry={DEFAULT_COUNTRY[l] ?? "US"}
      canEdit={ent.can("finance", "edit")}
    />
  );
}
