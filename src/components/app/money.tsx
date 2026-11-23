"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { currencyFlag, formatMoney, share } from "@/lib/app/money";
import { Pill } from "./states";

/** Balance per currency ("Balances" reference, DS19). */
export function BalanceTile({ cents, currency, caption, href, locale }: { cents: number; currency: string; caption?: string; href?: string; locale: string }) {
  const body = (
    <>
      <span className="text-xl leading-none" aria-hidden>
        {currencyFlag(currency)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">{formatMoney(cents, currency, locale)}</p>
        {caption && <p className="truncate text-xs text-muted-foreground">{caption}</p>}
      </div>
      {href && (
        <span className="grid size-[30px] place-items-center rounded-lg border bg-card" aria-hidden>
          <ChevronRight className="size-4" />
        </span>
      )}
    </>
  );
  const cls = "flex items-center gap-3 rounded-xl border bg-card px-5 py-4";
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-muted/50")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export type Tx = { id: string; date: string; title: string; sub?: string; cents: number; currency: string; href?: string };

/** Transactions with tabs (Paid / Pending / Expenses). Income shows in green with "+", expenses neutral with "−". */
export function TxList({ tabs, locale, empty }: { tabs: { key: string; label: string; items: Tx[] }[]; locale: string; empty: string }) {
  const [tab, setTab] = useState(tabs[0]?.key);
  const items = tabs.find((t) => t.key === tab)?.items ?? [];
  return (
    <div>
      <div className="flex gap-5 border-b px-5" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn("-mb-px border-b-2 border-transparent py-3 text-muted-foreground", tab === t.key && "border-foreground font-medium text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ul className="divide-y">
        {items.map((x) => (
          <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-5 py-3 sm:grid-cols-[96px_minmax(0,1fr)_auto_30px]">
            <span className="hidden text-xs text-muted-foreground tabular-nums sm:block">{x.date}</span>
            <div className="min-w-0">
              <p className="truncate font-medium">{x.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                <span className="sm:hidden">{x.date} · </span>
                {x.sub}
              </p>
            </div>
            <span className={cn("font-medium tabular-nums", x.cents > 0 && "text-success")}>{formatMoney(x.cents, x.currency, locale, { sign: true })}</span>
            {x.href ? (
              <Link href={x.href} className="hidden size-[30px] place-items-center rounded-lg border sm:grid" aria-label={x.title}>
                <ChevronRight className="size-4" />
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
          </li>
        ))}
        {!items.length && <li className="px-5 py-8 text-center text-sm text-muted-foreground">{empty}</li>}
      </ul>
    </div>
  );
}

/** Paid vs pending as thin vertical bars (Property Overview reference) + two legend rows with shares. */
export function ThinBars({
  paidCents,
  pendingCents,
  currency,
  locale,
  labels,
  bars = 30,
}: {
  paidCents: number;
  pendingCents: number;
  currency: string;
  locale: string;
  labels: { paid: string; pending: string; total: string };
  bars?: number;
}) {
  const total = paidCents + pendingCents;
  const paidBars = total ? Math.round((paidCents / total) * bars) : 0;
  return (
    <div>
      <p className="text-[28px] leading-9 font-semibold tabular-nums">
        {formatMoney(total, currency, locale)} <span className="text-sm font-normal text-muted-foreground">{labels.total}</span>
      </p>
      <div className="my-3.5 flex h-14 gap-1" aria-hidden>
        {Array.from({ length: bars }, (_, i) => (
          <span key={i} className={cn("flex-1 rounded-full", i < paidBars ? "bg-success" : "bg-success/40")} />
        ))}
      </div>
      {[
        { label: labels.paid, cents: paidCents, dot: "bg-success", tone: "success" as const },
        { label: labels.pending, cents: pendingCents, dot: "bg-success/40", tone: "neutral" as const },
      ].map((r) => (
        <div key={r.label} className="mt-2 flex items-center gap-2.5 rounded-[10px] bg-muted px-3 py-2.5">
          <span className={cn("size-2 rounded-full", r.dot)} aria-hidden />
          <span className="flex-1">{r.label}</span>
          <span className="text-xs text-muted-foreground tabular-nums">{formatMoney(r.cents, currency, locale)}</span>
          <Pill tone={r.tone}>{share(r.cents, total)}%</Pill>
        </div>
      ))}
    </div>
  );
}

export type FxPoint = { date: string; rate: number };

/** Exchange-rate card body: range toggle + line chart + latest rate with its date (source shown by the caller). */
export function FxChart({
  points,
  base,
  quote,
  locale,
  ranges,
  initialRange,
  rateLabel,
}: {
  points: FxPoint[];
  base: string;
  quote: string;
  locale: string;
  ranges: { key: string; label: string; days: number }[];
  initialRange: string;
  rateLabel: string;
}) {
  const [range, setRange] = useState(initialRange);
  const days = ranges.find((r) => r.key === range)?.days ?? 30;
  const data = points.slice(-days);
  const last = data.at(-1);
  const config = { rate: { label: `${base}→${quote}`, color: "var(--chart-1)" } } satisfies ChartConfig;
  const fmt = new Intl.NumberFormat(locale, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return (
    <div>
      <div className="inline-flex gap-0.5 rounded-lg bg-muted p-[3px]" role="tablist">
        {ranges.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={range === r.key}
            onClick={() => setRange(r.key)}
            className={cn("rounded-md px-2.5 py-1 text-xs text-muted-foreground", range === r.key && "bg-card text-foreground shadow-xs")}
          >
            {r.label}
          </button>
        ))}
      </div>
      <ChartContainer config={config} className="mt-3 aspect-auto h-[100px] w-full">
        <LineChart data={data} margin={{ left: 0, right: 4, top: 6, bottom: 0 }} accessibilityLayer>
          <XAxis dataKey="date" hide />
          <YAxis domain={["auto", "auto"]} hide />
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
          <Line dataKey="rate" type="monotone" stroke="var(--color-rate)" strokeWidth={2} dot={false} />
        </LineChart>
      </ChartContainer>
      {last && (
        <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm">
          {/* UI audit L-08: no doubled "·" and the date never splits across lines. */}
          <span className="text-xs whitespace-nowrap text-muted-foreground">
            1 {base} · {rateLabel && rateLabel !== "·" ? `${rateLabel} ` : ""}
            {last.date}
          </span>
          <b className="shrink-0 tabular-nums">
            {fmt.format(last.rate)} {quote}
          </b>
        </p>
      )}
    </div>
  );
}
