"use client";

import { useState } from "react";
import { AlertTriangle, CircleAlert, ShieldQuestion } from "lucide-react";
import { checkOffer, SCAM_SOURCES, type ScamResult } from "@/lib/tools/scam-check";
import type { ToolsCopy } from "@/lib/tools/copy";
import { cn } from "@/lib/utils";

type C = ToolsCopy["scam"];

const LEVEL_STYLE = {
  high: "border-danger/50 bg-danger/10",
  low: "border-warning/50 bg-warning/10",
  none: "border-line bg-white/[0.03]",
} as const;

/**
 * Suspicious-offer checker (spec 2026-11-18 §1). Runs `checkOffer` in the browser: the pasted text is never sent anywhere.
 * `variant="app"` uses the app's light/dark tokens; the default is the dark site look.
 */
export function ScamChecker({ c, variant = "site" }: { c: C; variant?: "site" | "app" }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ScamResult | null>(null);
  const app = variant === "app";
  const muted = app ? "text-muted-foreground" : "text-text-muted";
  const box = app ? "border bg-card" : "border border-white/[0.14] bg-white/[0.035]";
  const run = (t: string) => setResult(t.trim() ? checkOffer(t) : null);

  return (
    <div className="flex flex-col gap-6">
      <form
        className={cn("rounded-2xl p-4 sm:p-5", box)}
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
      >
        <label htmlFor="scam-text" className="text-sm font-medium">
          {c.label}
        </label>
        <textarea
          id="scam-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          maxLength={20000}
          placeholder={c.placeholder}
          className={cn("mt-2 w-full resize-y rounded-xl p-3 text-base leading-relaxed outline-none focus:ring-2", app ? "border bg-background focus:ring-ring" : "border border-white/10 bg-black/20 text-text placeholder:text-text-muted focus:ring-accent/60")}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" className={cn("h-11 rounded-xl px-5 text-sm font-semibold", app ? "bg-brand-button text-white hover:bg-brand-button/90" : "bg-white text-[#09090b] hover:bg-white/90")}>
            {c.button}
          </button>
          <button
            type="button"
            onClick={() => {
              setText(c.exampleText);
              run(c.exampleText);
            }}
            className={cn("h-11 rounded-xl px-4 text-sm font-medium", app ? "border hover:bg-muted" : "border border-white/[0.14] hover:bg-white/[0.05]")}
          >
            {c.example}
          </button>
          {text && (
            <button
              type="button"
              onClick={() => {
                setText("");
                setResult(null);
              }}
              className={cn("h-11 px-3 text-sm underline-offset-4 hover:underline", muted)}
            >
              {c.clear}
            </button>
          )}
        </div>
        <p className={cn("mt-3 text-xs", muted)}>{c.privacy}</p>
      </form>

      <div aria-live="polite">
        {result && (
          <section className={cn("rounded-2xl border p-5 sm:p-6", LEVEL_STYLE[result.level])}>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              {result.level === "high" ? <AlertTriangle className="size-5 text-danger" aria-hidden /> : result.level === "low" ? <CircleAlert className="size-5 text-warning" aria-hidden /> : <ShieldQuestion className="size-5" aria-hidden />}
              {c.levels[result.level]}
            </h2>
            <p className={cn("mt-1.5 text-sm leading-relaxed", muted)}>{c.levelBody[result.level]}</p>
            {result.signals.length > 0 && (
              <ul className="mt-5 flex flex-col gap-3">
                {result.signals.map((s) => (
                  <li key={s.id} className={cn("rounded-xl p-4", box)}>
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", s.severity === "high" ? "bg-danger/15 text-danger" : s.severity === "medium" ? "bg-warning/15 text-warning" : app ? "bg-muted" : "bg-white/10")}>
                        {c.severity[s.severity]}
                      </span>
                      {c.signals[s.id].title}
                    </p>
                    <p className={cn("mt-1 text-sm leading-relaxed", muted)}>{c.signals[s.id].body}</p>
                    <p className={cn("mt-2 text-xs", muted)}>
                      {c.found} <q className="italic">{s.match}</q>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <section className={cn("rounded-2xl p-5", box)}>
        <h2 className="font-semibold">{c.always.title}</h2>
        <ul className={cn("mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed", muted)}>
          {c.always.items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className={cn("mt-4 text-xs leading-relaxed", muted)}>
          {c.sources}{" "}
          <a href={SCAM_SOURCES.ftc} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {c.sourceFtc}
          </a>
          {" · "}
          <a href={SCAM_SOURCES.ic3} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {c.sourceIc3}
          </a>
        </p>
        <p className={cn("mt-2 text-xs leading-relaxed", muted)}>{c.disclaimer}</p>
        <p className={cn("mt-2 text-xs leading-relaxed", muted)}>{c.report}</p>
      </section>
    </div>
  );
}
