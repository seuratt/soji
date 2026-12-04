"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, Plus, Trash2, Trophy } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { InfoTip } from "@/components/app/v2/ui/info-tip";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { afterTransfer, compareJobs, convert, targetRate, type JobOffer } from "@/lib/app/calc";
import { calcLimit, calcValue } from "@/lib/app/calc-input";
import { fmtMoney } from "@/lib/app/format";
import { intlLocale } from "@/lib/app/money";
import { saveSimulation, deleteSimulation } from "@/app/actions/app-calc";
import type { CALC_COPY } from "@/lib/app/copy-calc";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import type { FxDay } from "@/lib/app/fx";
import { ToolPage } from "./tool-shell";

type C = (typeof CALC_COPY)["en"];
type PayField = { key: string; label: string; n: number; median: number; p25: number; p75: number };
export type CalcSim = { id: string; kind: string; label: string; input: Record<string, unknown> };
type Tab = "target" | "compare" | "fx";
const TABS: Tab[] = ["target", "compare", "fx"];
const NO_COUNTRY = "none";
const RANGES = [
  { key: "d7", days: 7 },
  { key: "d30", days: 22 },
  { key: "d90", days: 66 },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

type Job = { id: string; label: string; rate: string; currency: string; hours: string; fee: string };

/**
 * Calculadora de tarifa v2 (APP-532 part B). Same maths and data as v1 (`lib/app/calc`, ECB rates, Pay Index, saved
 * simulations); numbers are read in the account's language (calc-input.ts). Three tools in a Segmented (`?tab=`), the Pay
 * Index and the saved simulations beside them. Every plan (D6).
 */
export function CalculatorScreen({
  c,
  v,
  locale,
  back,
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
  v: ToolsV2Copy;
  locale: string;
  back: { href: string; label: string };
  rates: Record<string, number>;
  ecb: FxDay[];
  currencies: string[];
  taxCountries: { code: string; name: string }[];
  defaultCountry: string;
  defaultCurrency: string;
  pay: { fields: PayField[]; overall: PayField | null; updated: string | null };
  sims: CalcSim[];
  limitNote: string | null;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const run = useUndoable();
  const [tab, setTabState] = React.useState<Tab>(() => {
    const t = params?.get("tab");
    return (TABS as string[]).includes(t ?? "") ? (t as Tab) : "target";
  });
  const setTab = (next: Tab) => {
    setTabState(next);
    const q = new URLSearchParams(window.location.search);
    if (next === "target") q.delete("tab");
    else q.set("tab", next);
    const qs = q.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  };
  const [t, setT] = React.useState({ net: "2000", currency: defaultCurrency, hours: "30", vacation: "4", expenses: "100", fee: "3", country: defaultCountry });
  const [jobs, setJobs] = React.useState<Job[]>([
    { id: "1", label: "", rate: "20", currency: "USD", hours: "20", fee: "3" },
    { id: "2", label: "", rate: "18", currency: "EUR", hours: "20", fee: "0" },
  ]);
  const [base, setBase] = React.useState(defaultCurrency);
  const [fx, setFx] = React.useState({ amount: "1000", from: "USD", to: defaultCurrency, fee: "0", fixed: "0" });
  const [payKey, setPayKey] = React.useState("all");
  const [simName, setSimName] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [range, setRange] = React.useState<RangeKey>("d30");

  const val = (raw: string, id: string) => calcValue(raw, id, locale);
  const num = (raw: string, id: string) => val(raw, id) ?? 0;
  const money = (n: number, cur: string) => fmtMoney(Math.round(n * 100), cur, locale);
  const nf = (n: number, digits = 0) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(n);

  // ECB rates (EUR base) → "units per 1 USD" like the tax engine, so all conversions share one source when available.
  const fxRates = React.useMemo(() => {
    const day = ecb[0];
    if (!day?.rates.USD) return rates;
    const usd = day.rates.USD;
    return { ...rates, ...Object.fromEntries(Object.entries(day.rates).map(([k, r]) => [k, r / usd])) };
  }, [ecb, rates]);

  const targetIds = [
    ["t-net", t.net],
    ["t-hours", t.hours],
    ["t-vac", t.vacation],
    ["t-exp", t.expenses],
    ["t-fee", t.fee],
  ] as const;
  const targetValid = targetIds.every(([id, raw]) => val(raw, id) != null);
  const target = targetValid
    ? targetRate({ netMonthly: num(t.net, "t-net"), hoursPerWeek: num(t.hours, "t-hours"), vacationWeeks: num(t.vacation, "t-vac"), expensesMonthly: num(t.expenses, "t-exp"), feePct: num(t.fee, "t-fee"), country: t.country, currency: t.currency }, fxRates)
    : null;
  const compared = compareJobs(
    jobs.map<JobOffer>((j, i) => ({ id: j.id, label: j.label || fillCopy(v.calc.job, { n: i + 1 }), rate: num(j.rate, "j-r"), currency: j.currency, hoursPerWeek: num(j.hours, "j-h"), feePct: num(j.fee, "j-f") })),
    base,
    fxRates,
  );
  const transfer = afterTransfer(num(fx.amount, "fx-a"), fx.from, fx.to, fxRates, num(fx.fee, "fx-fee"), num(fx.fixed, "fx-fixed"));
  const series = React.useMemo(
    () => ecb.filter((d) => d.rates[fx.from] && d.rates[fx.to]).map((d) => ({ date: d.date, rate: d.rates[fx.to]! / d.rates[fx.from]! })).reverse(),
    [ecb, fx.from, fx.to],
  );
  const days = RANGES.find((r) => r.key === range)!.days;
  const shown = series.slice(-days);
  const lastDate = series.at(-1)?.date;
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
  const payRow = payKey === "all" ? pay.overall : (pay.fields.find((f) => f.key === payKey) ?? null);
  const curOptions = currencies.map((x) => ({ value: x, label: x }));

  const errorFor = (id: string, raw: string) => {
    const lim = calcLimit(id);
    if (!lim || val(raw, id) != null) return undefined;
    return c.range.replace("{min}", nf(lim[0])).replace("{max}", nf(lim[1]));
  };
  /** The ⓘ after a label: what the field really asks for (InfoTip, 04/12). */
  const info = (label: string, text: string) => <InfoTip label={fillCopy(c.help.label, { label })} text={text} />;
  const numField = (id: string, label: string, raw: string, onChange: (x: string) => void, help?: string) => (
    <Field label={label} id={id} error={errorFor(id, raw)} info={help ? info(label, help) : undefined}>
      <Input value={raw} inputMode="decimal" autoComplete="off" onChange={(e) => onChange(e.target.value)} />
    </Field>
  );

  const save = async () => {
    setSaving(true);
    const kind = tab === "target" ? "TARGET" : tab === "compare" ? "COMPARE" : "FX";
    const data = tab === "target" ? t : tab === "compare" ? { jobs, base } : fx;
    const r = await saveSimulation(kind, simName.trim() || c.tabs[tab], data);
    setSaving(false);
    if (r.ok) {
      toast.success(c.saved.done);
      setSimName("");
      router.refresh();
    } else toast.error(r.error === "limit" ? c.saved.limit : c.saved.empty);
  };
  const load = (s: CalcSim) => {
    if (s.kind === "TARGET") {
      setT({ ...t, ...(s.input as typeof t) });
      setTab("target");
    } else if (s.kind === "COMPARE") {
      const x = s.input as { jobs?: Job[]; base?: string };
      if (Array.isArray(x.jobs)) setJobs(x.jobs);
      if (x.base) setBase(x.base);
      setTab("compare");
    } else {
      setFx({ ...fx, ...(s.input as typeof fx) });
      setTab("fx");
    }
  };
  const remove = (s: CalcSim) => {
    const i = sims.findIndex((x) => x.id === s.id);
    const nextId = sims[i + 1]?.id ?? sims[i - 1]?.id;
    run({
      do: async () => {
        const r = await deleteSimulation(s.id);
        if (!r.ok) throw new Error("delete");
        router.refresh();
      },
      undo: async () => {
        const r = await saveSimulation(s.kind as "TARGET" | "COMPARE" | "FX", s.label, s.input);
        if (!r.ok) throw new Error("restore");
        router.refresh();
      },
      message: v.calc.simDeleted,
      focusAfter: () => (nextId ? document.querySelector<HTMLElement>(`[data-sim-row="${nextId}"] .v2-row-hit`) : document.getElementById("calc-sim-name")),
    });
  };
  const kindTab = (k: string): Tab => (k === "TARGET" ? "target" : k === "COMPARE" ? "compare" : "fx");

  return (
    <ToolPage header={{ title: c.title, description: c.intro, back }}>
      <Segmented<Tab> ariaLabel={v.calc.tabsLabel} value={tab} onChange={setTab} options={TABS.map((k) => ({ value: k, label: c.tabs[k] }))} className="v2-calc-tabs" />

      <div className="v2-calc">
        <div className="v2-calc-main">
          {tab === "target" && (
            <Panel>
              <div className="v2-calc-result" aria-live="polite">
                {target ? (
                  <>
                    <p className="v2-caption v2-calc-kicker">{c.target.result}</p>
                    <p className="v2-calc-big num">
                      {money(target.hourly, t.currency)} <span className="v2-meta">{c.target.perHour}</span>
                    </p>
                    {t.currency !== "USD" && target.hourlyUsd != null && <p className="v2-meta">{c.target.inUsd.replace("{usd}", money(target.hourlyUsd, "USD"))}</p>}
                    <dl className="v2-kv">
                      {(
                        [
                          [c.target.perYear, target.grossYear],
                          [c.target.tax, target.taxYear],
                          [c.target.fees, target.feesYear],
                          [c.target.costs, target.expensesYear],
                        ] as const
                      ).map(([k, n]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd className="num">{money(n, t.currency)}</dd>
                        </div>
                      ))}
                    </dl>
                    {!target.taxModelled && <p className="v2-caption">{c.target.notModelled}</p>}
                  </>
                ) : (
                  <p className="v2-body">{c.fixFields}</p>
                )}
              </div>
              <div className="v2-form-grid">
                {numField("t-net", c.target.net, t.net, (x) => setT({ ...t, net: x }), c.help.target.net)}
                <Field label={c.target.currency} id="t-cur" info={info(c.target.currency, c.help.target.currency)}>
                  <Select options={curOptions} value={t.currency} onValueChange={(x) => setT({ ...t, currency: x })} />
                </Field>
                {numField("t-hours", c.target.hours, t.hours, (x) => setT({ ...t, hours: x }), c.help.target.hours)}
                {numField("t-vac", c.target.vacation, t.vacation, (x) => setT({ ...t, vacation: x }), c.help.target.vacation)}
                {numField("t-exp", c.target.expenses, t.expenses, (x) => setT({ ...t, expenses: x }), c.help.target.expenses)}
                {numField("t-fee", c.target.fee, t.fee, (x) => setT({ ...t, fee: x }), c.help.target.fee)}
                <Field label={c.target.country} id="t-country" className="v2-calc-span" info={info(c.target.country, c.help.target.country)}>
                  <Select
                    options={[{ value: NO_COUNTRY, label: c.target.noCountry }, ...taxCountries.map((x) => ({ value: x.code, label: x.name }))]}
                    value={t.country || NO_COUNTRY}
                    onValueChange={(x) => setT({ ...t, country: x === NO_COUNTRY ? "" : x })}
                  />
                </Field>
              </div>
            </Panel>
          )}

          {tab === "compare" && (
            <div className="v2-form-stack">
              <Field label={c.compare.base} id="cmp-base" className="v2-calc-base" info={info(c.compare.base, c.help.compare.base)}>
                <Select options={curOptions} value={base} onValueChange={setBase} />
              </Field>
              <List>
                {jobs.map((j, i) => {
                  const r = compared.find((x) => x.id === j.id);
                  const n = i + 1;
                  const best = r?.rank === 1 && r.netHourly != null;
                  return (
                    <div key={j.id} className="v2-calc-job" data-best={best ? "" : undefined}>
                      <div className="v2-calc-job-head">
                        <span className="v2-label">{j.label || fillCopy(v.calc.job, { n })}</span>
                        {best && (
                          <Chip tone="brand" size="sm" icon={<Trophy className="size-3.5" />}>
                            {v.calc.best}
                          </Chip>
                        )}
                        {jobs.length > 2 && (
                          <Button variant="icon" aria-label={`${c.compare.remove} ${j.label || fillCopy(v.calc.job, { n })}`} onClick={() => setJobs(jobs.filter((x) => x.id !== j.id))}>
                            <Trash2 aria-hidden />
                          </Button>
                        )}
                      </div>
                      <div className="v2-calc-job-grid">
                        <Field label={c.compare.label} id={`j-l-${i}`}>
                          <Input value={j.label} maxLength={60} placeholder={fillCopy(v.calc.job, { n })} onChange={(e) => setJobs(jobs.map((x) => (x.id === j.id ? { ...x, label: e.target.value } : x)))} />
                        </Field>
                        {numField(`j-r-${i}`, c.compare.rate, j.rate, (x) => setJobs(jobs.map((y) => (y.id === j.id ? { ...y, rate: x } : y))), c.help.compare.rate)}
                        <Field label={c.compare.currency} id={`j-c-${i}`}>
                          <Select options={curOptions} value={j.currency} onValueChange={(x) => setJobs(jobs.map((y) => (y.id === j.id ? { ...y, currency: x } : y)))} />
                        </Field>
                        {numField(`j-h-${i}`, c.compare.hours, j.hours, (x) => setJobs(jobs.map((y) => (y.id === j.id ? { ...y, hours: x } : y))), c.help.compare.hours)}
                        {numField(`j-f-${i}`, c.compare.fee, j.fee, (x) => setJobs(jobs.map((y) => (y.id === j.id ? { ...y, fee: x } : y))), c.help.compare.fee)}
                      </div>
                      <p className="v2-meta v2-calc-job-out" aria-live="polite">
                        {r?.netHourly == null ? (
                          c.compare.unknown
                        ) : (
                          <>
                            {c.compare.perHour}: <b className="num">{money(r.netHourly, base)}</b> · {c.compare.perMonth}: <span className="num">{money(r.netMonthly ?? 0, base)}</span>
                          </>
                        )}
                      </p>
                    </div>
                  );
                })}
              </List>
              {jobs.length < 4 && (
                <div>
                  <Button variant="secondary" onClick={() => setJobs([...jobs, { id: String(Date.now()), label: "", rate: "", currency: "USD", hours: "20", fee: "0" }])}>
                    <Plus aria-hidden /> {c.compare.add}
                  </Button>
                </div>
              )}
            </div>
          )}

          {tab === "fx" && (
            <Panel>
              <div className="v2-calc-result" aria-live="polite">
                <p className="v2-caption v2-calc-kicker">{c.fx.received}</p>
                <p className="v2-calc-big num">{transfer.received == null ? "—" : money(transfer.received, fx.to)}</p>
                {convert(1, fx.from, fx.to, fxRates) != null && (
                  <p className="v2-meta num">
                    {c.fx.rate}: 1 {fx.from} = {nf(convert(1, fx.from, fx.to, fxRates)!, 4)} {fx.to}
                  </p>
                )}
              </div>
              <div className="v2-calc-fx">
                {numField("fx-a", c.fx.amount, fx.amount, (x) => setFx({ ...fx, amount: x }), c.help.fx.amount)}
                <Field label={c.fx.from} id="fx-from">
                  <Select options={curOptions} value={fx.from} onValueChange={(x) => setFx({ ...fx, from: x })} />
                </Field>
                <div className="v2-calc-swap">
                  <Button variant="icon" aria-label={c.fx.swap} onClick={() => setFx({ ...fx, from: fx.to, to: fx.from })}>
                    <ArrowLeftRight aria-hidden />
                  </Button>
                </div>
                <Field label={c.fx.to} id="fx-to">
                  <Select options={curOptions} value={fx.to} onValueChange={(x) => setFx({ ...fx, to: x })} />
                </Field>
                {numField("fx-fee", c.fx.fee, fx.fee, (x) => setFx({ ...fx, fee: x }), c.help.fx.fee)}
                {numField("fx-fixed", `${c.fx.fixed} (${fx.from})`, fx.fixed, (x) => setFx({ ...fx, fixed: x }), c.help.fx.fixed)}
              </div>
              {series.length > 1 ? (
                <div className="v2-calc-chart">
                  <Segmented<RangeKey> size="sm" ariaLabel={v.calc.rangeLabel} value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r.key, label: v.calc.ranges[r.key] }))} />
                  <FxLine points={shown} ariaLabel={fillCopy(v.calc.chart, { base: fx.from, quote: fx.to, days: v.calc.ranges[range], first: nf(shown[0]?.rate ?? 0, 4), last: nf(shown.at(-1)?.rate ?? 0, 4) })} />
                  {lastDate && <p className="v2-caption">{c.fx.source.replace("{date}", dateFmt.format(new Date(`${lastDate}T12:00:00Z`)))}</p>}
                </div>
              ) : (
                <p className="v2-meta">{c.fx.noData}</p>
              )}
            </Panel>
          )}

          <p className="v2-caption v2-tools-note">{c.disclaimer}</p>
        </div>

        <div className="v2-calc-side">
          <Section title={c.pay.title} meta={pay.updated ? c.pay.updated.replace("{date}", dateFmt.format(new Date(pay.updated))) : undefined}>
            <Panel>
              <Field label={c.pay.field} id="pay-field">
                <Select options={[{ value: "all", label: c.pay.overall }, ...pay.fields.map((f) => ({ value: f.key, label: f.label }))]} value={payKey} onValueChange={setPayKey} />
              </Field>
              {payRow ? (
                <div className="v2-calc-pay">
                  <p className="v2-caption">{c.pay.median}</p>
                  <p className="v2-calc-mid num">
                    {money(payRow.median, "USD")}
                    <span className="v2-meta">/h</span>
                  </p>
                  <p className="v2-meta num">
                    {c.pay.range}: {money(payRow.p25, "USD")} – {money(payRow.p75, "USD")}
                  </p>
                  <p className="v2-caption">{c.pay.roles.replace("{n}", String(payRow.n))}</p>
                </div>
              ) : (
                <p className="v2-meta">{c.pay.none}</p>
              )}
            </Panel>
          </Section>

          <Section title={c.saved.title}>
            <form
              className="v2-calc-save"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <Field label={c.saved.name} id="calc-sim-name">
                <Input value={simName} maxLength={80} placeholder={c.tabs[tab]} onChange={(e) => setSimName(e.target.value)} />
              </Field>
              <Button type="submit" variant="secondary" loading={saving}>
                {c.saved.save}
              </Button>
            </form>
            {sims.length ? (
              <List>
                {sims.map((s) => (
                  <Row
                    key={s.id}
                    data-sim-row={s.id}
                    title={s.label}
                    meta={<Chip size="sm">{c.tabs[kindTab(s.kind)]}</Chip>}
                    onClick={() => load(s)}
                    actionLabel={c.saved.load}
                    hoverActions={
                      <Button variant="icon" aria-label={`${c.saved.remove} ${s.label}`} onClick={() => remove(s)}>
                        <Trash2 aria-hidden />
                      </Button>
                    }
                  />
                ))}
              </List>
            ) : (
              <p className="v2-meta">{c.saved.empty}</p>
            )}
            {limitNote && <p className="v2-caption v2-tools-note">{limitNote}</p>}
          </Section>
        </div>
      </div>
    </ToolPage>
  );
}

/** A small exchange-rate line (screen-local, tokens only). Decorative strokes; the summary is the group's name. */
function FxLine({ points, ariaLabel }: { points: { date: string; rate: number }[]; ariaLabel: string }) {
  const w = 600;
  const h = 140;
  if (points.length < 2) return null;
  const rates = points.map((p) => p.rate);
  const min = Math.min(...rates);
  const max = Math.max(...rates);
  const span = max - min || 1;
  const d = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - 8 - ((p.rate - min) / span) * (h - 16);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg className="v2-calc-line" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={ariaLabel}>
      <path d={d} fill="none" stroke="var(--v2-brand)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
