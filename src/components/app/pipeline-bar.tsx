import { cn } from "@/lib/utils";

export type PipelineRow = { key: string; label: string; count: number };

/** Neutral greys from light to dark, the last stage in the brand colour (CRM "Sales pipeline" reference, DS10/DS13). */
const SWATCH = ["bg-chart-5", "bg-chart-4", "bg-chart-3", "bg-chart-2", "bg-brand"];
const swatch = (i: number, n: number) => (i === n - 1 ? SWATCH[4] : SWATCH[Math.min(i, 3)]);

/**
 * Application funnel: one stacked bar plus a row per stage with count and share.
 * Shares are of the total shown; the numbers are always printed (colour is never the only signal).
 */
export function PipelineBar({ rows, summary }: { rows: PipelineRow[]; summary?: string }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return (
    <div>
      <div className="mb-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={summary ?? rows.map((r) => `${r.label}: ${r.count}`).join(", ")}>
        {total > 0 &&
          rows.map((r, i) =>
            r.count ? <span key={r.key} className={cn("h-full", swatch(i, rows.length))} style={{ width: `${(r.count / total) * 100}%` }} /> : null,
          )}
      </div>
      <ul className="flex flex-col">
        {rows.map((r, i) => (
          <li key={r.key} className="grid grid-cols-[10px_minmax(9ch,1fr)_40px] items-center gap-2.5 py-2 2xl:grid-cols-[10px_minmax(9ch,1fr)_72px_40px]">
            <span className={cn("size-2.5 rounded-full", swatch(i, rows.length))} aria-hidden />
            <span className="truncate">
              {r.label} <span className="text-xs text-muted-foreground tabular-nums">· {r.count}</span>
            </span>
            <span className="hidden h-1.5 overflow-hidden rounded-full bg-muted 2xl:block" aria-hidden>
              <span className={cn("block h-full rounded-full", i === rows.length - 1 ? "bg-brand" : "bg-chart-4")} style={{ width: `${pct(r.count)}%` }} />
            </span>
            <span className="text-right text-xs text-muted-foreground tabular-nums">{pct(r.count)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
