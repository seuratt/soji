"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ToolsCopy } from "@/lib/tools/copy";
import { setAside, taskToHourly, vaultSuggestion } from "@/lib/tools/calc";
import { comparePayouts, PAYOUT_CURRENCIES, PAYOUT_DATA, type PayoutCurrency, type WiseLive } from "@/lib/tools/payout";
import { buildMessage, messageWords, MESSAGE_ROLES, type MessageInput, type MessageRole } from "@/lib/tools/message";

/** Free tools (spec 2026-11-18 §15). `app` switches to the app's tokens; the default is the dark site look. */
type V = { app?: boolean };
const look = (app?: boolean) => ({
  muted: app ? "text-muted-foreground" : "text-text-muted",
  box: app ? "border bg-card" : "border border-white/[0.14] bg-white/[0.035]",
  input: cn("h-11 w-full rounded-xl px-3 text-base outline-none focus:ring-2", app ? "border bg-background focus:ring-ring" : "border border-white/10 bg-black/20 text-text focus:ring-accent/60"),
});
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`));
const num = (s: string) => Number(s.replace(",", "."));
const fmt = (n: number, locale: string, currency?: string) =>
  new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, currency ? { style: "currency", currency, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 }).format(n);

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5 text-sm font-medium", className)}>
      {label}
      {children}
    </label>
  );
}

export function TaskRateTool({ c, locale, app }: { c: ToolsCopy["taskRate"]; locale: string } & V) {
  const L = look(app);
  const [pay, setPay] = useState("2");
  const [min, setMin] = useState("6");
  const [target, setTarget] = useState("25");
  const [cur, setCur] = useState("USD");
  const r = taskToHourly(num(pay), num(min), target ? num(target) : null);
  return (
    <div className="grid gap-5">
      <div className={cn("grid gap-4 rounded-2xl p-5 sm:grid-cols-2", L.box)}>
        <Field label={c.pay}>
          <input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} className={L.input} />
        </Field>
        <Field label={c.minutes}>
          <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} className={L.input} />
        </Field>
        <Field label={c.target}>
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} className={L.input} />
        </Field>
        <Field label={c.currency}>
          <select value={cur} onChange={(e) => setCur(e.target.value)} className={L.input}>
            {["USD", "EUR", "GBP"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
      {r && (
        <section aria-live="polite" className={cn("rounded-2xl p-5", L.box)}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className={cn("text-sm", L.muted)}>{c.hourly}</p>
              <p className="text-3xl font-semibold tabular-nums">{fmt(r.hourly, locale, cur)}</p>
            </div>
            <div>
              <p className={cn("text-sm", L.muted)}>{c.tasksPerHour}</p>
              <p className="text-3xl font-semibold tabular-nums">{fmt(r.tasksPerHour, locale)}</p>
            </div>
          </div>
          {r.vsTarget != null && (
            <p className={cn("mt-4 font-medium", r.vsTarget >= 0 ? "text-success" : "text-warning")}>
              {fill(r.vsTarget >= 0 ? c.above : c.below, { pct: Math.round(Math.abs(r.vsTarget) * 100) })}
            </p>
          )}
          {r.minutesForTarget != null && r.vsTarget != null && r.vsTarget < 0 && <p className={cn("mt-1 text-sm", L.muted)}>{fill(c.fastest, { min: fmt(r.minutesForTarget, locale) })}</p>}
          <p className={cn("mt-4 text-xs", L.muted)}>{c.note}</p>
        </section>
      )}
    </div>
  );
}

export function VaultTool({ c, locale, countries, defaultCountry, app }: { c: ToolsCopy["vault"]; locale: string; countries: { code: string; label: string }[]; defaultCountry: string } & V) {
  const L = look(app);
  const [country, setCountry] = useState(defaultCountry);
  const [yearly, setYearly] = useState("30000");
  const [payment, setPayment] = useState("1500");
  const s = useMemo(() => vaultSuggestion(country, num(yearly)), [country, yearly]);
  const split = s ? setAside(num(payment) || 0, s.lines.map((l) => ({ name: l.name ?? c.lines[l.id as keyof typeof c.lines] ?? l.id, percent: l.percent }))) : null;
  return (
    <div className="grid gap-5">
      <div className={cn("grid gap-4 rounded-2xl p-5 sm:grid-cols-3", L.box)}>
        <Field label={c.country}>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className={L.input}>
            {countries.map((x) => (
              <option key={x.code} value={x.code}>
                {x.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={fill(c.yearly, { currency: s?.currency ?? "" })}>
          <input inputMode="decimal" value={yearly} onChange={(e) => setYearly(e.target.value)} className={L.input} />
        </Field>
        <Field label={fill(c.payment, { currency: s?.currency ?? "" })}>
          <input inputMode="decimal" value={payment} onChange={(e) => setPayment(e.target.value)} className={L.input} />
        </Field>
      </div>
      {s && split && (
        <section aria-live="polite" className={cn("rounded-2xl p-5", L.box)}>
          <p className="text-xl font-semibold">{fill(c.suggested, { pct: fmt(s.total, locale) })}</p>
          <p className={cn("mt-4 text-sm font-medium", L.muted)}>{c.fromPayment}</p>
          <ul className="mt-2 divide-y text-sm">
            {s.lines.map((l, i) => (
              <li key={l.id} className="flex justify-between gap-3 py-2">
                <span>
                  {/* The official name (IRS, INSS…) when the calculator has one, otherwise the generic label. */}
                  {l.name ?? c.lines[l.id as keyof typeof c.lines] ?? l.id} <span className={L.muted}>({fmt(l.percent, locale)}%)</span>
                </span>
                <span className="tabular-nums">{fmt(split.parts[i]?.amount ?? 0, locale, s.currency)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 py-2 font-semibold">
              <span>{c.total}</span>
              <span className="tabular-nums">{fmt(split.total, locale, s.currency)}</span>
            </li>
            <li className="flex justify-between gap-3 py-2">
              <span>{c.keep}</span>
              <span className="tabular-nums">{fmt(split.keep, locale, s.currency)}</span>
            </li>
          </ul>
          <p className={cn("mt-4 text-xs", L.muted)}>
            {fill(c.regime, { name: s.regime, year: s.taxYear })}{" "}
            <a href={s.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {fill(c.source, { label: s.source.label })}
            </a>
          </p>
          <p className={cn("mt-1 text-xs", L.muted)}>{c.disclaimer}</p>
        </section>
      )}
    </div>
  );
}

export function PayoutTool({ c, locale, wise, app }: { c: ToolsCopy["payout"]; locale: string; wise: Partial<Record<PayoutCurrency, WiseLive>> } & V) {
  const L = look(app);
  const [amount, setAmount] = useState("1000");
  const [cur, setCur] = useState<PayoutCurrency>(locale === "pt" ? "EUR" : locale === "hi" ? "INR" : "EUR");
  const live = wise[cur] ?? null;
  const rows = comparePayouts(num(amount), live);
  const usd = (n: number) => fmt(n, locale, "USD");
  return (
    <div className="grid gap-5">
      <div className={cn("grid gap-4 rounded-2xl p-5 sm:grid-cols-2", L.box)}>
        <Field label={c.amount}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={L.input} />
        </Field>
        <Field label={c.currency}>
          <select value={cur} onChange={(e) => setCur(e.target.value as PayoutCurrency)} className={L.input}>
            {PAYOUT_CURRENCIES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
      <ol aria-live="polite" className="grid gap-3">
        {rows.map((r, i) => {
          const d = PAYOUT_DATA[r.provider];
          return (
            <li key={r.provider} className={cn("rounded-2xl p-5", L.box, i === 0 && (app ? "border-brand/50" : "border-accent/50"))}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-lg font-semibold capitalize">
                  {i + 1}. {r.provider === "paypal" ? "PayPal" : r.provider === "payoneer" ? "Payoneer" : "Wise"}
                </p>
                <p className="text-right">
                  <span className={cn("block text-xs", L.muted)}>{c.keep}</span>
                  <span className="text-xl font-semibold tabular-nums">{r.keepLow === r.keepHigh ? usd(r.keepHigh) : fill(c.range, { low: usd(r.keepLow), high: usd(r.keepHigh) })}</span>
                </p>
              </div>
              <p className={cn("mt-1 text-sm", L.muted)}>
                {c.cost}: {r.costLow === r.costHigh ? usd(r.costLow) : fill(c.range, { low: usd(r.costLow), high: usd(r.costHigh) })}
              </p>
              <ul className={cn("mt-2 list-disc space-y-0.5 pl-5 text-xs", L.muted)}>
                {r.live && live && <li>{fill(c.live, { date: live.at })}</li>}
                {d.notes.map((n) => (
                  <li key={n}>{c.notes[n as keyof typeof c.notes]}</li>
                ))}
              </ul>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <a href={d.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {c.official}
                </a>
                <span className={L.muted}>{fill(c.checked, { date: d.checked })}</span>
                {d.affiliateUrl && (
                  <a href={d.affiliateUrl} target="_blank" rel="sponsored noopener noreferrer" className="underline underline-offset-2">
                    {r.provider} →
                  </a>
                )}
              </p>
            </li>
          );
        })}
      </ol>
      <div className={cn("grid gap-1 text-xs", L.muted)}>
        <p>{c.order}</p>
        {Object.values(PAYOUT_DATA).some((d) => d.affiliateUrl) && <p>{c.affiliate}</p>}
        <p>{c.disclaimer}</p>
        <p>{c.which}</p>
      </div>
    </div>
  );
}

export function MessageTool({ c, app }: { c: ToolsCopy["message"] } & V) {
  const L = look(app);
  const [v, setV] = useState<MessageInput>({ role: "evaluator", jobTitle: "", company: "", name: "", years: "", field: "", skills: "", languages: "", hours: "" });
  const [copied, setCopied] = useState(false);
  const text = buildMessage(v);
  const set = (k: keyof MessageInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const inputs: (keyof MessageInput)[] = ["jobTitle", "company", "name", "years", "field", "skills", "languages", "hours"];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className={cn("grid content-start gap-4 rounded-2xl p-5", L.box)}>
        <Field label={c.role}>
          <select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as MessageRole })} className={L.input}>
            {MESSAGE_ROLES.map((r) => (
              <option key={r} value={r}>
                {c.roles[r]}
              </option>
            ))}
          </select>
        </Field>
        {inputs.map((k) => (
          <Field key={k} label={c[k as keyof typeof c] as string}>
            <input value={v[k]} maxLength={160} onChange={set(k)} className={L.input} inputMode={k === "years" || k === "hours" ? "numeric" : undefined} />
          </Field>
        ))}
      </div>
      <section className={cn("flex flex-col rounded-2xl p-5", L.box)}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">{c.result}</h2>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(text).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              });
            }}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium", app ? "border hover:bg-muted" : "border border-white/[0.14] hover:bg-white/[0.05]")}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? c.copied : c.copy}
          </button>
        </div>
        <pre lang="en" className="mt-3 flex-1 font-sans text-sm leading-relaxed whitespace-pre-wrap">
          {text}
        </pre>
        <p className={cn("mt-3 text-xs", L.muted)}>{fill(c.words, { n: messageWords(text) })}</p>
        <p className={cn("mt-1 text-xs", L.muted)}>{c.tip}</p>
      </section>
    </div>
  );
}
