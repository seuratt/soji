"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { AlertCapture } from "@/components/alert-capture";
import { snapMinPay } from "@/lib/alerts";
import { getCountryFacet } from "@/lib/job-facets";
import { track } from "@/lib/track";
import { COUNTRIES, COUNTRY_BY_CODE, defaultParams } from "@/lib/tax/countries";
import type { Country, LineId, ParamDef, Rates } from "@/lib/tax/types";

type Props = { rates: Rates; liveRates: boolean; countryCode: string };
type Period = "hour" | "day" | "month" | "year";

const SEGMENTS = ["bg-accent", "bg-signal", "bg-sky-400", "bg-rose-400", "bg-violet-400", "bg-amber-300", "bg-teal-400"];
const COST_LINES: ReadonlySet<LineId> = new Set<LineId>(["expenses", "accounting", "retirement"]);
const DEFAULTS = { amount: "60", period: "hour" as Period, hours: "30", days: "5", weeks: "48" };

const field =
  "w-full rounded-xl border border-line bg-white/[0.04] px-4 py-2.5 text-base text-text placeholder:text-text-muted focus:border-accent/70 focus:outline-none";
/** Native selects get their arrow drawn here so it keeps the same inset as the text on the left. */
const chevron =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239ba0b4' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")";
const selectStyle = { backgroundImage: chevron, backgroundRepeat: "no-repeat", backgroundPosition: "right 1rem center", backgroundSize: "1rem" } as const;
const selectClass = `${field} appearance-none pr-11`;
const smallSelectClass = "appearance-none rounded-lg border border-line bg-white/[0.04] py-1.5 pl-3 pr-9 text-text";

function Select({ className = selectClass, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={className} style={selectStyle} />;
}

export function FreelanceCalculator({ rates, liveRates, countryCode }: Props) {
  const t = useTranslations("calc");
  const locale = useLocale();
  const router = useRouter();

  const country = COUNTRY_BY_CODE.get(countryCode) as Country;
  const isUsd = country.currency === "USD";

  const [regimeId, setRegimeId] = useState(country.regimes[0].id);
  const regime = country.regimes.find((r) => r.id === regimeId) ?? country.regimes[0];

  const [amount, setAmount] = useState(DEFAULTS.amount);
  const [period, setPeriod] = useState<Period>(DEFAULTS.period);
  const [hours, setHours] = useState(DEFAULTS.hours);
  const [days, setDays] = useState(DEFAULTS.days);
  const [weeks, setWeeks] = useState(DEFAULTS.weeks);
  const [earnIn, setEarnIn] = useState<"USD" | "LOCAL">("USD");
  const [showIn, setShowIn] = useState<"LOCAL" | "USD">("LOCAL");
  const [rateText, setRateText] = useState(String(rates[country.currency] ?? 1));
  const [params, setParams] = useState<Record<string, number>>(defaultParams(regime));
  const [custom, setCustom] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);

  // Restore a shared state from the URL once, after mount (so server and client markup match on first paint).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const get = (k: string) => q.get(k);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state (storage, cookie or URL) read once after mount so the first client render matches the server HTML
    if (get("a")) setAmount(get("a")!);
    if (get("p") && ["hour", "day", "month", "year"].includes(get("p")!)) setPeriod(get("p") as Period);
    if (get("h")) setHours(get("h")!);
    if (get("d")) setDays(get("d")!);
    if (get("w")) setWeeks(get("w")!);
    if (get("cur") === "LOCAL") setEarnIn("LOCAL");
    if (get("fx")) setRateText(get("fx")!);
    const r = country.regimes.find((x) => x.id === get("r"));
    if (r) {
      setRegimeId(r.id);
      const next = defaultParams(r);
      for (const d of r.params ?? []) if (get(`x_${d.id}`) !== null) next[d.id] = Number(get(`x_${d.id}`)) || 0;
      setParams(next);
    }
    setReady(true);
  }, [country]);

  const fxRate = isUsd ? 1 : Number(rateText) > 0 ? Number(rateText) : (rates[country.currency] ?? 1);
  const num = (s: string) => (Number.isFinite(Number(s)) && Number(s) > 0 ? Number(s) : 0);
  const enteredAnnual =
    period === "hour" ? num(amount) * num(hours) * num(weeks) : period === "day" ? num(amount) * num(days) * num(weeks) : period === "month" ? num(amount) * 12 : num(amount);
  const earnsUsd = earnIn === "USD" && !isUsd;
  const grossLocal = earnsUsd ? enteredAnnual * fxRate : enteredAnnual;
  const workingHours = period === "hour" ? num(hours) * num(weeks) : period === "day" ? num(days) * num(weeks) * 8 : num(hours) * num(weeks) || 1440;

  // Keep the address bar in sync so any state can be shared as a link.
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams({ a: amount, p: period, h: hours, d: days, w: weeks, r: regimeId });
    if (earnIn === "LOCAL" && !isUsd) q.set("cur", "LOCAL");
    if (!isUsd && Number(rateText) !== rates[country.currency]) q.set("fx", rateText);
    for (const d of regime.params ?? []) if (params[d.id] !== d.default) q.set(`x_${d.id}`, String(params[d.id]));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }, [ready, amount, period, hours, days, weeks, regimeId, earnIn, rateText, params, regime, rates, country, isUsd]);

  const names = useMemo(() => new Intl.DisplayNames([locale], { type: "region" }), [locale]);
  const result = useMemo(() => regime.compute(grossLocal, params), [regime, grossLocal, params]);

  const rows = result.lines.map((line, i) => {
    const key = `${line.id}-${i}`;
    const raw = overrides[key];
    const manual = raw !== undefined && raw.trim() !== "" && Number.isFinite(Number(raw)) ? Number(raw) : null;
    const value = manual !== null ? (grossLocal * manual) / 100 : line.amount;
    return { key, line, amount: value, computedPct: grossLocal > 0 ? (line.amount / grossLocal) * 100 : 0 };
  });
  const visible = rows.filter((r) => r.amount > 0 || overrides[r.key] !== undefined);
  const taxRows = visible.filter((r) => !COST_LINES.has(r.line.id));
  const costRows = visible.filter((r) => COST_LINES.has(r.line.id));
  const totalTax = taxRows.reduce((s, r) => s + r.amount, 0);
  const totalCost = costRows.reduce((s, r) => s + r.amount, 0);
  const netLocal = grossLocal - totalTax - totalCost;

  const outCurrency = showIn === "USD" && !isUsd ? "USD" : country.currency;
  const conv = (n: number) => (outCurrency === "USD" && !isUsd ? n / fxRate : n);
  const fmt = (n: number, digits: number, currency = outCurrency) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: digits }).format(n);
  const money = (n: number) => fmt(conv(n), 0);
  const money2 = (n: number) => fmt(conv(n), 2);
  const percent = (n: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(n);
  const incomeCurrency = earnsUsd || isUsd ? "USD" : country.currency;
  const dateLabel = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric" }).format(new Date(country.verified));
  const effective = grossLocal > 0 ? totalTax / grossLocal : 0;
  // The alert is offered only after the visitor has actually calculated something (any input differs from the defaults).
  const calculated = amount !== DEFAULTS.amount || period !== DEFAULTS.period || hours !== DEFAULTS.hours || days !== DEFAULTS.days || weeks !== DEFAULTS.weeks || earnIn !== "USD";
  const netUsdPerHour = workingHours > 0 ? netLocal / workingHours / (isUsd ? 1 : fxRate) : 0;
  const alertPay = snapMinPay(netUsdPerHour) ?? 25;

  const sortedCountries = useMemo(() => [...COUNTRIES].sort((a, b) => names.of(a.code)!.localeCompare(names.of(b.code)!, locale)), [names, locale]);

  const goToCountry = (code: string) => {
    const next = COUNTRY_BY_CODE.get(code) as Country;
    track("calculator_country_change", { country: next.code });
    const q = new URLSearchParams({ a: amount, p: period, h: hours, d: days, w: weeks });
    if (earnIn === "LOCAL" && next.currency !== "USD") q.set("cur", "LOCAL");
    router.push(`/freelance-calculator/${next.slug}?${q}`);
  };
  const changeRegime = (id: string) => {
    track("calculator_regime_change", { country: country.code, regime: id });
    const r = country.regimes.find((x) => x.id === id) ?? country.regimes[0];
    setRegimeId(r.id);
    setParams(defaultParams(r));
    setOverrides({});
  };
  const reset = () => {
    setAmount(DEFAULTS.amount);
    setPeriod(DEFAULTS.period);
    setHours(DEFAULTS.hours);
    setDays(DEFAULTS.days);
    setWeeks(DEFAULTS.weeks);
    setEarnIn("USD");
    setRateText(String(rates[country.currency] ?? 1));
    changeRegime(country.regimes[0].id);
    setCustom(false);
  };
  const share = async () => {
    try {
      track("calculator_share", { country: country.code });
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable: the address bar already holds the link */
    }
  };

  const labelOf = (id: string, name?: string) => (name ? `${t(`lines.${id}`)} (${name})` : t(`lines.${id}`));
  const colorOf = (key: string) => {
    const i = taxRows.concat(costRows).findIndex((r) => r.key === key);
    return SEGMENTS[(i < 0 ? 0 : i) % SEGMENTS.length];
  };
  const segments = taxRows.concat(costRows).filter((r) => r.amount > 0);
  const share100 = (n: number) => (grossLocal > 0 ? Math.max(0, (n / grossLocal) * 100) : 0);

  const numberInput = (id: string, value: string, set: (v: string) => void) => (
    <input id={id} type="number" inputMode="decimal" min="0" step="any" value={value} onChange={(e) => set(e.target.value)} className={field} />
  );

  const renderParam = (p: ParamDef) => {
    if (p.kind === "toggle")
      return (
        <label key={p.id} className="flex items-center gap-2.5 text-sm text-text-muted">
          <input type="checkbox" checked={!!params[p.id]} onChange={(e) => setParams({ ...params, [p.id]: e.target.checked ? 1 : 0 })} className="size-4 accent-[var(--color-accent)]" />
          {t(`params.${p.id}`)}
        </label>
      );
    if (p.kind === "select")
      return (
        <div key={p.id}>
          <label htmlFor={`fc-p-${p.id}`} className="text-sm text-text-muted">{t(`params.${p.id}`)}</label>
          <Select id={`fc-p-${p.id}`} value={String(params[p.id])} onChange={(e) => setParams({ ...params, [p.id]: Number(e.target.value) })} className={`${selectClass} mt-1`}>
            {p.options.map((o) => (
              <option key={o.key} value={o.value}>{t(`options.${o.key}`)}</option>
            ))}
          </Select>
        </div>
      );
    return (
      <div key={p.id}>
        <label htmlFor={`fc-p-${p.id}`} className="text-sm text-text-muted">{t(`params.${p.id}`)}</label>
        <input
          id={`fc-p-${p.id}`}
          type="number"
          inputMode="decimal"
          min={p.min}
          max={p.max}
          step={p.step}
          value={params[p.id]}
          onChange={(e) => setParams({ ...params, [p.id]: Math.max(0, Number(e.target.value) || 0) })}
          className={`${field} mt-1`}
        />
      </div>
    );
  };

  const resultRow = (r: (typeof visible)[number]) => (
    <tr key={r.key} className="border-t border-line">
      <td className="px-2 py-3 text-text sm:px-4">
        <span className={`mr-2 inline-block size-2 rounded-full ${colorOf(r.key)}`} aria-hidden="true" />
        {labelOf(r.line.id, r.line.name)}
      </td>
      <td className="px-2 py-3 text-right text-text sm:px-4">−{money(r.amount)}</td>
      <td className="px-2 py-3 text-right text-text-muted sm:px-4">−{money(r.amount / 12)}</td>
      <td className="px-2 py-3 text-right text-text-muted sm:px-4">
        {custom ? (
          <span className="inline-flex items-center gap-1">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.1"
              aria-label={`${t("yourPct")}: ${t(`lines.${r.line.id}`)}`}
              placeholder={r.computedPct.toFixed(1)}
              value={overrides[r.key] ?? ""}
              onChange={(e) => setOverrides({ ...overrides, [r.key]: e.target.value })}
              className="w-20 rounded-lg border border-line bg-white/[0.04] px-2 py-1 text-right text-text"
            />
            %
          </span>
        ) : (
          percent(r.computedPct / 100)
        )}
      </td>
    </tr>
  );

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      {/* Inputs */}
      <div className="space-y-5 rounded-2xl border border-line bg-paper-soft p-5 sm:p-6">
        <div>
          <label htmlFor="fc-country" className="text-sm font-medium text-text">{t("country")}</label>
          <Select id="fc-country" value={country.code} onChange={(e) => goToCountry(e.target.value)} className={`${selectClass} mt-1.5`}>
            {sortedCountries.map((c) => (
              <option key={c.code} value={c.code}>{names.of(c.code)} ({c.currency})</option>
            ))}
          </Select>
        </div>

        {country.regimes.length > 1 && (
          <div>
            <label htmlFor="fc-regime" className="text-sm font-medium text-text">{t("regime")}</label>
            <Select id="fc-regime" value={regime.id} onChange={(e) => changeRegime(e.target.value)} className={`${selectClass} mt-1.5`}>
              {country.regimes.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </Select>
          </div>
        )}

        <div className="space-y-3 border-t border-line pt-5">
          <p className="text-sm font-medium text-text">{t("income")}</p>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div>
              <label htmlFor="fc-amount" className="sr-only">{t("amount")}</label>
              {numberInput("fc-amount", amount, setAmount)}
            </div>
            {!isUsd ? (
              <div>
                <label htmlFor="fc-earn" className="sr-only">{t("incomeIn")}</label>
                <Select id="fc-earn" value={earnIn} onChange={(e) => setEarnIn(e.target.value as "USD" | "LOCAL")} className={`${selectClass} w-auto`}>
                  <option value="USD">USD</option>
                  <option value="LOCAL">{country.currency}</option>
                </Select>
              </div>
            ) : (
              <span className="flex items-center px-1 text-sm text-text-muted">USD</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="fc-period" className="text-sm text-text-muted">{t("per")}</label>
            <Select id="fc-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)} className={`${selectClass} flex-1`}>
              <option value="hour">{t("periodHour")}</option>
              <option value="day">{t("periodDay")}</option>
              <option value="month">{t("periodMonth")}</option>
              <option value="year">{t("periodYear")}</option>
            </Select>
          </div>

          {(period === "hour" || period === "day") && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fc-hours" className="text-sm text-text-muted">{period === "hour" ? t("hours") : t("daysWeek")}</label>
                <div className="mt-1">{period === "hour" ? numberInput("fc-hours", hours, setHours) : numberInput("fc-days", days, setDays)}</div>
              </div>
              <div>
                <label htmlFor="fc-weeks" className="text-sm text-text-muted">{t("weeks")}</label>
                <div className="mt-1">{numberInput("fc-weeks", weeks, setWeeks)}</div>
              </div>
            </div>
          )}
          <p className="text-xs text-text-muted" aria-live="polite">
            {t("annualEquivalent", {
              annual: fmt(enteredAnnual, 0, incomeCurrency),
              monthly: fmt(enteredAnnual / 12, 0, incomeCurrency),
            })}
          </p>
        </div>

        {!isUsd && (
          <div>
            <label htmlFor="fc-fx" className="text-sm font-medium text-text">{t("fx")} {country.currency}</label>
            <div className="mt-1.5">{numberInput("fc-fx", rateText, setRateText)}</div>
            <p className="mt-1.5 text-xs text-text-muted">{liveRates ? t("fxLive") : t("fxFallback")}</p>
          </div>
        )}

        {regime.params && regime.params.length > 0 && (
          <fieldset className="space-y-3 border-t border-line pt-4">
            <legend className="text-sm font-medium text-text">{t("regimeSettings")}</legend>
            {regime.params.map(renderParam)}
          </fieldset>
        )}

        <div className="border-t border-line pt-4">
          <label className="flex items-center gap-2.5 text-sm font-medium text-text">
            <input type="checkbox" checked={custom} onChange={(e) => { setCustom(e.target.checked); if (e.target.checked) track("calculator_customize_rates", { country: country.code }); }} className="size-4 accent-[var(--color-accent)]" />
            {t("customizeTitle")}
          </label>
          {custom && <p className="mt-2 text-xs text-text-muted">{t("customizeHelp")}</p>}
        </div>

        <div className="flex gap-3 border-t border-line pt-4">
          <button type="button" onClick={reset} className="flex-1 rounded-full border border-line px-4 py-2 text-sm text-text-muted transition-colors hover:text-text">
            {t("resetAll")}
          </button>
          <button type="button" onClick={share} className="flex-1 rounded-full border border-line px-4 py-2 text-sm text-text-muted transition-colors hover:text-text" aria-live="polite">
            {copied ? t("copied") : t("share")}
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="min-w-0">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-paper-soft p-4">
            <p className="text-xs text-text-muted">{t("gross")}</p>
            <p className="font-display mt-1 text-2xl font-semibold tabular-nums text-text">{money(grossLocal)}</p>
            <p className="text-xs text-text-muted">{money(grossLocal / 12)} {t("monthly").toLowerCase()}</p>
          </div>
          <div className="rounded-2xl border border-line bg-paper-soft p-4">
            <p className="text-xs text-text-muted">{t("taxes")}</p>
            <p className="font-display mt-1 text-2xl font-semibold tabular-nums text-text">{money(totalTax)}</p>
            <p className="text-xs text-text-muted">{t("effective")}: {percent(effective)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4">
            <p className="text-xs text-text-muted">{t("net")}</p>
            <p className="font-display mt-1 text-2xl font-semibold tabular-nums text-text">{money(netLocal)}</p>
            <p className="text-xs text-text-muted">{money(netLocal / 12)} {t("monthly").toLowerCase()}</p>
          </div>
        </div>

        {result.warnings?.map((w) => (
          <p key={w.key} role="alert" className="mt-4 rounded-xl border border-signal/50 bg-signal/10 px-4 py-3 text-sm text-text">
            {t(w.key === "notModeled" ? "notModeled" : "overLimit", { limit: fmt(w.limit ?? 0, 0, country.currency) })}
          </p>
        ))}

        <section className="mt-6" aria-label={t("whereMoney")}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-text">{t("whereMoney")}</h2>
            {!isUsd && (
              <div className="flex items-center gap-2 text-sm">
                <label htmlFor="fc-show" className="text-text-muted">{t("showIn")}</label>
                <Select id="fc-show" value={showIn} onChange={(e) => setShowIn(e.target.value as "LOCAL" | "USD")} className={smallSelectClass}>
                  <option value="LOCAL">{country.currency}</option>
                  <option value="USD">USD</option>
                </Select>
              </div>
            )}
          </div>

          <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-line" role="img" aria-label={t("kept", { pct: percent(grossLocal > 0 ? netLocal / grossLocal : 0) })}>
            {segments.map((r) => (
              <div key={r.key} className={colorOf(r.key)} style={{ width: `${share100(r.amount)}%` }} title={labelOf(r.line.id, r.line.name)} />
            ))}
            <div className="bg-emerald-400" style={{ width: `${share100(netLocal)}%` }} title={t("net")} />
          </div>
          <p className="mt-2 text-sm text-text-muted">{t("kept", { pct: percent(grossLocal > 0 ? netLocal / grossLocal : 0) })}</p>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-2 py-3 font-semibold sm:px-4">{t("line")}</th>
                  <th className="px-2 py-3 text-right font-semibold sm:px-4">{t("annual")}</th>
                  <th className="px-2 py-3 text-right font-semibold sm:px-4">{t("monthly")}</th>
                  <th className="px-2 py-3 text-right font-semibold sm:px-4">{custom ? t("yourPct") : t("pctCol")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-t border-line font-medium text-text">
                  <td className="px-2 py-3 sm:px-4">{t("gross")}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{money(grossLocal)}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{money(grossLocal / 12)}</td>
                  <td className="px-2 py-3 text-right text-text-muted sm:px-4">100%</td>
                </tr>
                {taxRows.map(resultRow)}
                <tr className="border-t border-line font-medium text-text">
                  <td className="px-2 py-3 sm:px-4">{t("taxes")}</td>
                  <td className="px-2 py-3 text-right sm:px-4">−{money(totalTax)}</td>
                  <td className="px-2 py-3 text-right sm:px-4">−{money(totalTax / 12)}</td>
                  <td className="px-2 py-3 text-right text-text-muted sm:px-4">{percent(effective)}</td>
                </tr>
                {costRows.length > 0 && (
                  <>
                    {costRows.map(resultRow)}
                    <tr className="border-t border-line font-medium text-text">
                      <td className="px-2 py-3 sm:px-4">{t("costsTotal")}</td>
                      <td className="px-2 py-3 text-right sm:px-4">−{money(totalCost)}</td>
                      <td className="px-2 py-3 text-right sm:px-4">−{money(totalCost / 12)}</td>
                      <td className="px-2 py-3 text-right text-text-muted sm:px-4">{percent(grossLocal > 0 ? totalCost / grossLocal : 0)}</td>
                    </tr>
                  </>
                )}
                <tr className="border-t border-line bg-emerald-400/10 font-semibold text-text">
                  <td className="px-2 py-3 sm:px-4">{t("net")}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{money(netLocal)}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{money(netLocal / 12)}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{percent(grossLocal > 0 ? netLocal / grossLocal : 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="text-text-muted">
              {t("hourlyNet")}: <strong className="text-text">{workingHours > 0 ? money2(netLocal / workingHours) : "—"}{t("perHourShort")}</strong>
            </p>
            {custom && Object.values(overrides).some((v) => v) && (
              <button type="button" onClick={() => setOverrides({})} className="rounded-full border border-line px-3 py-1.5 text-text-muted transition-colors hover:text-text">
                {t("reset")}
              </button>
            )}
          </div>
        </section>

        {calculated && (
          <div className="mt-8">
            <AlertCapture
              context="calculator"
              source={country.slug}
              locale={locale}
              prefill={{ country: country.slug, minPay: alertPay }}
              vars={{ country: names.of(country.code) ?? country.code, x: alertPay }}
            />
            <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {getCountryFacet(country.slug) && (
                <Link href={`/jobs/country/${country.slug}`} className="text-accent-strong hover:underline">
                  {t("rolesForCountry", { country: names.of(country.code) ?? country.code })} →
                </Link>
              )}
              <Link href="/pay-index" className="text-accent-strong hover:underline">
                {t("compareMarket")} →
              </Link>
            </p>
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-line bg-paper-soft p-5 text-sm leading-relaxed text-text-muted">
          <h3 className="font-semibold text-text">{t("rulesUsed")}: {regime.name}</h3>
          <p className="mt-2">{regime.detail}</p>
          <p className="mt-3">
            {t("taxYear", { year: country.taxYear })} · {t("checked", { date: dateLabel })} · {t("source")}:{" "}
            <a href={country.source.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-text">
              {country.source.label}
            </a>
          </p>
          <h3 className="mt-5 font-semibold text-text">{t("assumptionsTitle")}</h3>
          <p className="mt-2">{t("assumptions")}</p>
          <p className="mt-3 text-text">{t("disclaimer")}</p>
        </section>
      </div>
    </div>
  );
}
