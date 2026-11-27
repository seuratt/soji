import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { VAULT_COPY } from "@/lib/app/copy-vault";
import { todayIn } from "@/lib/app/calendar";
import { intlLocale } from "@/lib/app/money";
import { fmtDate } from "@/lib/app/format";
import { COUNTRIES } from "@/lib/tax/countries";
import { VaultBoard, type TaxProfileRow } from "@/components/app/vault-board";
import { LockedPreview } from "@/components/app/states";
import { VaultScreen } from "@/components/app/v2/screens/money-tools/vault-screen";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { TOOLS_V2_COPY } from "@/lib/app/copy-tools-v2";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";


export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: VAULT_COPY[appLocale((await params).locale)].title };
}

const DEFAULT_COUNTRY: Record<string, string> = { en: "US", pt: "PT", es: "ES" };

/** Tax vault (spec 2026-11-18 §4). Same access as finance. Amounts are paid income in the account's finance currency. */
export default async function VaultPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = VAULT_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const v2 = (await currentUiVersion()) === "v2" && pageReady("vault", toSearchParams(await searchParams));
  const back = { href: appPath(l, "/finance"), label: MONEY_V2_COPY[l].back };
  if (!ent.can("finance", "view")) {
    // APP-532 B: one upsell in v2 (R4), never the blurred v1 preview.
    if (v2) return <VaultScreen c={c} v={TOOLS_V2_COPY[l]} locale={l} base={account.financeCurrency} back={back} profiles={[]} monthCents={0} yearCents={0} payments={[]} countries={[]} defaultCountry="US" canEdit={false} locked />;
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
  if (v2) {
    return (
      <VaultScreen
        c={c}
        v={TOOLS_V2_COPY[l]}
        locale={l}
        base={account.financeCurrency}
        back={back}
        profiles={rows.map((p) => ({ id: p.id, name: p.name, country: p.country, active: p.active, createdAt: p.createdAt.toISOString(), lines: Array.isArray(p.lines) ? (p.lines as { name: string; percent: number }[]) : [] }))}
        monthCents={sum(inMonth)}
        yearCents={sum(entries)}
        payments={inMonth.slice(0, 30).map((e) => ({ id: e.id, date: fmtDate(e.date, "list", l, { timeZone: "UTC" }), label: [e.platform, e.project].filter(Boolean).join(" · ") || "—", cents: e.amountBaseCents ?? 0 }))}
        countries={countries}
        defaultCountry={DEFAULT_COUNTRY[l] ?? "US"}
        canEdit={ent.can("finance", "edit")}
        locked={false}
      />
    );
  }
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
