import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale } from "@/lib/app/copy";
import { CALC_COPY } from "@/lib/app/copy-calc";
import { Calculator } from "@/components/app/calculator";
import { getRates } from "@/lib/tax/fx";
import { COUNTRIES } from "@/lib/tax/countries";
import { FX_CURRENCIES, getEcbHistory } from "@/lib/app/fx";
import { getPayIndex } from "@/lib/pay-index";
import { intlLocale } from "@/lib/app/money";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CALC_COPY[appLocale((await params).locale)].title };
}

/** Calculator (APP-090…093): free for every signed-in account (D6). Tax numbers are estimates from src/lib/tax. */
export default async function CalculatorPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = CALC_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const [{ rates }, ecb, pi, sims, profile] = await Promise.all([
    getRates(),
    getEcbHistory(),
    getPayIndex(l),
    appDb().calcSim.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true } }),
  ]);
  const regionName = new Intl.DisplayNames([intlLocale(l)], { type: "region" });
  const taxCountries = COUNTRIES.map((x) => ({ code: x.code, name: regionName.of(x.code) ?? x.code })).sort((a, b) => a.name.localeCompare(b.name, intlLocale(l)));
  const country = profile?.country && COUNTRIES.some((x) => x.code === profile.country) ? profile.country : l === "es" ? "ES" : l === "pt" ? "PT" : "";
  const stat = (key: string, label: string, s: { n: number; median: number; p25: number; p75: number }) => ({ key, label, n: s.n, median: s.median, p25: s.p25, p75: s.p75 });

  return (
    <Calculator
      c={c}
      locale={l}
      rates={rates}
      ecb={ecb}
      currencies={[...FX_CURRENCIES]}
      taxCountries={taxCountries}
      defaultCountry={country}
      defaultCurrency={l === "en" ? "USD" : "EUR"}
      pay={{
        overall: pi.overall ? stat("all", c.pay.overall, pi.overall) : null,
        fields: pi.fields.map((f) => stat(f.category.slug, (f.category.name as Record<string, string | undefined>)[l] ?? f.category.name.en, f.stat)),
        updated: pi.lastUpdated?.toISOString() ?? null,
      }}
      sims={sims.map((s) => ({ id: s.id, kind: s.kind, label: s.label, input: (s.input ?? {}) as Record<string, unknown> }))}
      limitNote={ent.paid ? null : c.saved.limit}
    />
  );
}
