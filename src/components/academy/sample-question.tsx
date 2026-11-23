"use client";

import { useState } from "react";
import type { SalesCopy } from "@/lib/academy/copy-sales";

/** An interactive sample so a visitor sees the real exam format. Runs entirely in the browser; the real exam is graded on the server. */
export function SampleQuestion({ c }: { c: SalesCopy["sample"] }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="rounded-3xl bg-surface p-5 sm:p-8">
      <p className="text-lg font-medium text-text">{c.question}</p>
      <div className="mt-5 grid gap-3" role="radiogroup">
        {c.options.map((o, i) => (
          <button key={o} type="button" role="radio" aria-checked={picked === i} disabled={picked !== null} onClick={() => setPicked(i)} className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-base focus-visible:outline-2 focus-visible:outline-accent ${picked === i ? (i === c.right ? "border-success bg-success/10" : "border-warning bg-warning/10") : "border-line bg-paper hover:border-accent/50"}`}>
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs">{picked === i ? (i === c.right ? "✓" : "✗") : ""}</span>{o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div role="status" className="mt-4">
          <p className={picked === c.right ? "text-success" : "text-text-muted"}>{picked === c.right ? c.correct : c.wrong}</p>
          <button type="button" onClick={() => setPicked(null)} className="mt-2 min-h-11 text-sm text-text-muted underline">{c.again}</button>
        </div>
      )}
    </div>
  );
}
