import type { ReactNode } from "react";
import { usd, type PayStat } from "@/lib/pay-index";

/** Compact pay table (label · roles · typical range · median) for the pay-by-country pages and the monthly report. */
export function PayStatTable({ rows, cols }: { rows: { key: string; label: ReactNode; stat: Pick<PayStat, "n" | "p25" | "p75" | "median"> }[]; cols: { label: string; roles: string; typical: string; median: string } }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-paper-soft text-xs uppercase tracking-wide text-text-muted">
          <tr>
            <th className="px-3 py-3 font-semibold sm:px-4">{cols.label}</th>
            <th className="px-3 py-3 text-right font-semibold sm:px-4">{cols.roles}</th>
            <th className="px-3 py-3 font-semibold sm:px-4">{cols.typical}</th>
            <th className="px-3 py-3 text-right font-semibold sm:px-4">{cols.median}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-line">
              <td className="px-3 py-3 font-medium text-text sm:px-4">{r.label}</td>
              <td className="px-3 py-3 text-right tabular-nums text-text-muted sm:px-4">{r.stat.n}</td>
              <td className="px-3 py-3 tabular-nums text-text sm:px-4">{`${usd(r.stat.p25)}–${usd(r.stat.p75)}`}</td>
              <td className="px-3 py-3 text-right font-semibold tabular-nums text-text sm:px-4">{usd(r.stat.median)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
