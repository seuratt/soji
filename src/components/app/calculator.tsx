"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeftRight, Info, Plus, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CardShell } from "./card-shell";
import { FxChart } from "./money";
import { Pill } from "./states";
import { afterTransfer, compareJobs, convert, targetRate, type JobOffer } from "@/lib/app/calc";
import { formatMoney, intlLocale } from "@/lib/app/money";
import { parseUserNumber } from "@/lib/app/numbers";
import { saveSimulation, deleteSimulation } from "@/app/actions/app-calc";
import type { CALC_COPY } from "@/lib/app/copy-calc";
import type { FxDay } from "@/lib/app/fx";

type C = (typeof CALC_COPY)["en"];
type PayField = { key: string; label: string; n: number; median: number; p25: number; p75: number };
type Sim = { id: string; kind: string; label: string; input: Record<string, unknown> };
const TABS = ["target", "compare", "fx"] as const;

// QA B-09: every number is read with the same parser ("2.000,50" works, "1e12"/"abc" do not) and checked against a sensible range.
const LIMITS: Record<string, [number, number]> = {
  "t-net": [0, 1_000_000], "t-hours": [1, 80], "t-vac": [0, 20], "t-exp": [0, 1_000_000], "t-fee": [0, 50],
  "j-r": [0, 10_000], "j-h": [1, 80], "j-f": [0, 50],
  "fx-a": [0, 1_000_000_000], "fx-fee": [0, 50], "fx-fixed": [0, 1_000_000],
};
const limitFor = (id: string) => LIMITS[id] ?? LIMITS[id.replace(/-\d+$/, "")];
const inRange = (v: string, id: string): number | null => {
  const n = parseUserNumber(v);
  const [lo, hi] = limitFor(id) ?? [-Infinity, Infinity];
  return n != null && n >= lo && n <= hi ? n : null;
};
const num = (v: string, id = "") => inRange(v, id) ?? 0;
const sel = "h-10 w-full rounded-md border bg-card px-2 text-sm";
const money = (v: number, cur: string, l: string) => formatMoney(Math.round(v * 100), cur, l);

export function Calculator({
  c,
  locale,
  rates,
  ecb,
  currencies,
  taxCountries,
  defaultCountry,
  defaultCurrency,
  pay,
  sims,
  limitNote,
}: {
  c: C;
  locale: string;
  rates: Record<string, number>;
  ecb: FxDay[];
  currencies: string[];
  taxCountries: { code: string; name: string }[];
  defaultCountry: string;
  defaultCurrency: string;
  pay: { fields: PayField[]; overall: PayField | null; updated: string | null };
  sims: Sim[];
  limitNote: string | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  // "?tab=compare" opens a tab directly (⌘K "Compare jobs", APP-514).
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => {
    const t = params?.get("tab");
    return (TABS as readonly string[]).includes(t ?? "") ? (t as (typeof TABS)[number]) : "target";
  });
  const [pending, start] = useTransition();
  const [t, setT] = useState({ net: "2000", currency: defaultCurrency, hours: "30", vacation: "4", expenses: "100", fee: "3", country: defaultCountry });
  const [jobs, setJobs] = useState<{ id: string; label: string; rate: string; currency: string; hours: string; fee: string }[]>([
    { id: "1", label: "", rate: "20", currency: "USD", hours: "20", fee: "3" },
    { id: "2", label: "", rate: "18", currency: "EUR", hours: "20", fee: "0" },
  ]);
  const [base, setBase] = useState(defaultCurrency);
  const [fx, setFx] = useState({ amount: "1000", from: "USD", to: defaultCurrency, fee: "0", fixed: "0" });
  const [payKey, setPayKey] = useState("all");
  const [simName, setSimName] = useState("");

  // ECB rates (EUR base) → "units per 1 USD" like the tax engine, so all conversions share one source when available.
  const fxRates = useMemo(() => {
    const day = ecb[0];
    if (!day?.rates.USD) return rates;
    const usd = day.rates.USD;
    return { ...rates, ...Object.fromEntries(Object.entries(day.rates).map(([k, v]) => [k, v / usd])) };
  }, [ecb, rates]);

  const targetValid = ([["t-net", t.net], ["t-hours", t.hours], ["t-vac", t.vacation], ["t-exp", t.expenses], ["t-fee", t.fee]] as const).every(([id, v]) => inRange(v, id) != null);
  const target = targetValid
    ? targetRate({ netMonthly: num(t.net, "t-net"), hoursPerWeek: num(t.hours, "t-hours"), vacationWeeks: num(t.vacation, "t-vac"), expensesMonthly: num(t.expenses, "t-exp"), feePct: num(t.fee, "t-fee"), country: t.country, currency: t.currency }, fxRates)
    : null;
  const compared = compareJobs(
    jobs.map<JobOffer>((j, i) => ({ id: j.id, label: j.label || c.compare.job.replace("{n}", String(i + 1)), rate: num(j.rate, "j-r"), currency: j.currency, hoursPerWeek: num(j.hours, "j-h"), feePct: num(j.fee, "j-f") })),
    base,
    fxRates,
  );
  const transfer = afterTransfer(num(fx.amount, "fx-a"), fx.from, fx.to, fxRates, num(fx.fee, "fx-fee"), num(fx.fixed, "fx-fixed"));
  const series = useMemo(
    () => ecb.filter((d) => d.rates[fx.from] && d.rates[fx.to]).map((d) => ({ date: d.date, rate: d.rates[fx.to]! / d.rates[fx.from]! })).reverse(),
    [ecb, fx.from, fx.to],
  );
  const lastDate = series.at(-1)?.date;
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
  const payRow = payKey === "all" ? pay.overall : pay.fields.find((f) => f.key === payKey) ?? null;

  const save = () =>
    start(async () => {
      const kind = tab === "target" ? "TARGET" : tab === "compare" ? "COMPARE" : "FX";
      const data = tab === "target" ? t : tab === "compare" ? { jobs, base } : fx;
      const r = await saveSimulation(kind, simName || c.tabs[tab], data);
      if (r.ok) {
        toast.success(c.saved.done);
        setSimName("");
        router.refresh();
      } else toast.error(r.error === "limit" ? c.saved.limit : c.saved.empty);
    });
  const load = (s: Sim) => {
    if (s.kind === "TARGET") {
      setT({ ...t, ...(s.input as typeof t) });
      setTab("target");
    } else if (s.kind === "COMPARE") {
      const v = s.input as { jobs: typeof jobs; base: string };
      if (Array.isArray(v.jobs)) setJobs(v.jobs);
      if (v.base) setBase(v.base);
      setTab("compare");
    } else {
      setFx({ ...fx, ...(s.input as typeof fx) });
      setTab("fx");
    }
  };

  const field = (id: string, label: string, value: string, onChange: (v: string) => void, props: React.ComponentProps<typeof Input> = {}) => {
    const lim = limitFor(id);
    const bad = !!lim && inRange(value, id) == null;
    const fmt = (n: number) => new Intl.NumberFormat(intlLocale(locale)).format(n);
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal" className="h-10" aria-invalid={bad || undefined} aria-describedby={bad ? `${id}-err` : undefined} {...props} />
        {bad && (
          <p id={`${id}-err`} className="text-xs text-destructive">
            {c.range.replace("{min}", fmt(lim[0])).replace("{max}", fmt(lim[1]))}
          </p>
        )}
      </div>
    );
  };
  const currencySelect = (id: string, label: string, value: string, onChange: (v: string) => void) => (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={sel} value={value} onChange={(e) => onChange(e.target.value)}>
        {currencies.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>

      <div className="inline-flex w-full gap-0.5 overflow-x-auto rounded-lg bg-muted p-[3px] max-sm:fade-x sm:w-auto sm:self-start" role="tablist">
        {TABS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("flex-1 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground sm:flex-none", tab === k && "bg-card text-foreground shadow-xs")}
          >
            {c.tabs[k]}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="grid gap-4 lg:col-span-8">
          {tab === "target" && (
            // UI audit §3.9 / L-20: on phones the result comes first, above the six fields.
            <CardShell title={c.tabs.target} bodyClassName="flex flex-col">
              <div className="grid gap-4 sm:grid-cols-2">
                {field("t-net", c.target.net, t.net, (v) => setT({ ...t, net: v }))}
                {currencySelect("t-cur", c.target.currency, t.currency, (v) => setT({ ...t, currency: v }))}
                {field("t-hours", c.target.hours, t.hours, (v) => setT({ ...t, hours: v }))}
                {field("t-vac", c.target.vacation, t.vacation, (v) => setT({ ...t, vacation: v }))}
                {field("t-exp", c.target.expenses, t.expenses, (v) => setT({ ...t, expenses: v }))}
                {field("t-fee", c.target.fee, t.fee, (v) => setT({ ...t, fee: v }))}
                <div className="grid gap-1.5 sm:col-span-2">
                  <Label htmlFor="t-country">{c.target.country}</Label>
                  <select id="t-country" className={sel} value={t.country} onChange={(e) => setT({ ...t, country: e.target.value })}>
                    <option value="">{c.target.noCountry}</option>
                    {taxCountries.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {!target && (
                <p className="mt-5 rounded-xl bg-muted p-4 text-sm text-muted-foreground max-sm:order-first max-sm:mt-0 max-sm:mb-5" aria-live="polite">
                  {c.fixFields}
                </p>
              )}
              {target && (
                <div className="mt-5 rounded-xl bg-muted p-4 max-sm:order-first max-sm:mt-0 max-sm:mb-5" aria-live="polite">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{c.target.result}</p>
                  <p className="mt-1 text-[32px] leading-10 font-semibold tabular-nums">
                    {money(target.hourly, t.currency, locale)} <span className="text-sm font-normal text-muted-foreground">{c.target.perHour}</span>
                  </p>
                  {t.currency !== "USD" && target.hourlyUsd != null && <p className="text-sm text-muted-foreground">{c.target.inUsd.replace("{usd}", money(target.hourlyUsd, "USD", locale))}</p>}
                  <dl className="mt-4 grid gap-1.5 text-sm">
                    {[
                      [c.target.perYear, target.grossYear],
                      [c.target.tax, target.taxYear],
                      [c.target.fees, target.feesYear],
                      [c.target.costs, target.expensesYear],
                    ].map(([k, v]) => (
                      <div key={k as string} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="tabular-nums">{money(v as number, t.currency, locale)}</dd>
                      </div>
                    ))}
                  </dl>
                  {!target.taxModelled && <p className="mt-3 text-xs text-muted-foreground">{c.target.notModelled}</p>}
                </div>
              )}
            </CardShell>
          )}

          {tab === "compare" && (
            <CardShell title={c.tabs.compare} action={<div className="w-28">{currencySelect("cmp-base", c.compare.base, base, setBase)}</div>}>
              <div className="grid gap-3">
                {jobs.map((j, i) => {
                  const r = compared.find((x) => x.id === j.id);
                  return (
                    <div key={j.id} className={cn("grid gap-3 rounded-lg border p-3 sm:grid-cols-[1.4fr_1fr_0.9fr_0.9fr_0.8fr_auto] sm:items-end", r?.rank === 1 && r.netHourly != null && "border-brand/50 bg-brand-soft/30")}>
                      {field(`j-l-${i}`, c.compare.label, j.label, (v) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, label: v } : x))), { inputMode: "text", placeholder: c.compare.job.replace("{n}", String(i + 1)) })}
                      {field(`j-r-${i}`, c.compare.rate, j.rate, (v) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, rate: v } : x))))}
                      {currencySelect(`j-c-${i}`, c.compare.currency, j.currency, (v) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, currency: v } : x))))}
                      {field(`j-h-${i}`, c.compare.hours, j.hours, (v) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, hours: v } : x))))}
                      {field(`j-f-${i}`, c.compare.fee, j.fee, (v) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, fee: v } : x))))}
                      <Button variant="ghost" size="icon" aria-label={c.compare.remove} disabled={jobs.length <= 2} onClick={() => setJobs(jobs.filter((x) => x.id !== j.id))}>
                        <Trash2 />
                      </Button>
                      <div className="flex flex-wrap items-center gap-2 text-sm sm:col-span-6">
                        {r?.netHourly == null ? (
                          <span className="text-muted-foreground">{c.compare.unknown}</span>
                        ) : (
                          <>
                            {r.rank === 1 && (
                              <Pill tone="brand" icon={<Trophy />}>
                                {c.compare.best}
                              </Pill>
                            )}
                            <span>
                              {c.compare.perHour}: <b className="tabular-nums">{money(r.netHourly, base, locale)}</b>
                            </span>
                            <span className="text-muted-foreground">
                              · {c.compare.perMonth}: <span className="tabular-nums">{money(r.netMonthly ?? 0, base, locale)}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {jobs.length < 4 && (
                  <Button variant="outline" className="justify-self-start" onClick={() => setJobs([...jobs, { id: String(Date.now()), label: "", rate: "", currency: "USD", hours: "20", fee: "0" }])}>
                    <Plus /> {c.compare.add}
                  </Button>
                )}
              </div>
            </CardShell>
          )}

          {tab === "fx" && (
            <CardShell title={c.tabs.fx}>
              <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
                <div className="grid gap-3">
                  {field("fx-a", c.fx.amount, fx.amount, (v) => setFx({ ...fx, amount: v }))}
                  {currencySelect("fx-from", c.fx.from, fx.from, (v) => setFx({ ...fx, from: v }))}
                </div>
                <Button variant="ghost" size="icon" aria-label={c.fx.swap} onClick={() => setFx({ ...fx, from: fx.to, to: fx.from })}>
                  <ArrowLeftRight />
                </Button>
                <div className="grid gap-3">
                  {field("fx-fee", c.fx.fee, fx.fee, (v) => setFx({ ...fx, fee: v }))}
                  {currencySelect("fx-to", c.fx.to, fx.to, (v) => setFx({ ...fx, to: v }))}
                </div>
                <div className="sm:col-span-3">{field("fx-fixed", `${c.fx.fixed} (${fx.from})`, fx.fixed, (v) => setFx({ ...fx, fixed: v }))}</div>
              </div>
              <div className="mt-5 rounded-xl bg-muted p-4" aria-live="polite">
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{c.fx.received}</p>
                <p className="mt-1 text-[28px] leading-9 font-semibold tabular-nums">{transfer.received == null ? "—" : money(transfer.received, fx.to, locale)}</p>
                {convert(1, fx.from, fx.to, fxRates) != null && (
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {c.fx.rate}: 1 {fx.from} = {new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 4 }).format(convert(1, fx.from, fx.to, fxRates)!)} {fx.to}
                  </p>
                )}
              </div>
              {series.length > 1 ? (
                <div className="mt-5">
                  <FxChart
                    key={`${fx.from}-${fx.to}`}
                    points={series}
                    base={fx.from}
                    quote={fx.to}
                    locale={intlLocale(locale)}
                    rateLabel="·"
                    initialRange="30"
                    ranges={[
                      { key: "7", label: "7D", days: 7 },
                      { key: "30", label: "30D", days: 22 },
                      { key: "90", label: "90D", days: 66 },
                    ]}
                  />
                  {lastDate && <p className="mt-2 text-xs text-muted-foreground">{c.fx.source.replace("{date}", dateFmt.format(new Date(`${lastDate}T12:00:00Z`)))}</p>}
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">{c.fx.noData}</p>
              )}
            </CardShell>
          )}

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {c.disclaimer}
          </p>
        </div>

        <div className="grid gap-4 lg:col-span-4">
          <CardShell title={c.pay.title} subtitle={pay.updated ? c.pay.updated.replace("{date}", dateFmt.format(new Date(pay.updated))) : undefined}>
            <div className="grid gap-1.5">
              <Label htmlFor="pay-field">{c.pay.field}</Label>
              <select id="pay-field" className={sel} value={payKey} onChange={(e) => setPayKey(e.target.value)}>
                <option value="all">{c.pay.overall}</option>
                {pay.fields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            {payRow ? (
              <div className="mt-4">
                <p className="text-xs text-muted-foreground">{c.pay.median}</p>
                <p className="text-[28px] leading-9 font-semibold tabular-nums">{money(payRow.median, "USD", locale)}<span className="text-sm font-normal text-muted-foreground">/h</span></p>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {c.pay.range}: {money(payRow.p25, "USD", locale)} – {money(payRow.p75, "USD", locale)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{c.pay.roles.replace("{n}", String(payRow.n))}</p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">{c.pay.none}</p>
            )}
          </CardShell>

          <CardShell title={c.saved.title} bodyClassName="p-0">
            {/* UI audit L-10: same side padding as the card body; stacks on phones. */}
            <div className="flex flex-col gap-2 border-b px-5 py-4 sm:flex-row">
              <Input aria-label={c.saved.name} placeholder={c.saved.name} value={simName} onChange={(e) => setSimName(e.target.value)} maxLength={80} className="h-9" />
              <Button size="sm" disabled={pending} onClick={save} className="h-9 bg-brand-button text-white hover:bg-brand-button/90">
                {c.saved.save}
              </Button>
            </div>
            <ul className="divide-y">
              {sims.map((s) => (
                <li key={s.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{s.label}</span>
                  <Pill>{c.tabs[s.kind === "TARGET" ? "target" : s.kind === "COMPARE" ? "compare" : "fx"]}</Pill>
                  <Button variant="ghost" size="sm" onClick={() => load(s)}>
                    {c.saved.load}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={c.saved.remove}
                    onClick={() =>
                      start(async () => {
                        await deleteSimulation(s.id);
                        router.refresh();
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
              {!sims.length && <li className="px-4 py-5 text-sm text-muted-foreground">{c.saved.empty}</li>}
            </ul>
            {limitNote && <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">{limitNote}</p>}
          </CardShell>
        </div>
      </div>
    </div>
  );
}
