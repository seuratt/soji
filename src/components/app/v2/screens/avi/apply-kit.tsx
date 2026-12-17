"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { toast } from "@/components/app/v2/ui/toast";
import { AVI_APPLY } from "@/lib/app/copy-avi";
import { appLocale } from "@/lib/app/copy";
import type { PrepAnswers } from "@/lib/app/job-prep/core";

const KEYS = ["whyUs", "availability", "salary", "workAuth"] as const;
const CHECKS = ["cv", "portfolio", "sent"] as const;

/**
 * Avi agent · assisted applying (SPEC_AVI_AGENTE 2026-12-17): the pre-written answers with a copy button each and a short
 * checklist, kept in this browser per role. The person sends the application on the company's page; Avi never does.
 */
export function AviApplyKit({ answers, locale, jobRef }: { answers: PrepAnswers; locale: string; jobRef: string }) {
  const c = AVI_APPLY[appLocale(locale)];
  const storeKey = `avi-check:${jobRef}`;
  // The panel only renders after a click (dialog), so reading localStorage on the first render is safe.
  const [done, setDone] = React.useState<Record<string, boolean>>(() => {
    try {
      return typeof window === "undefined" ? {} : (JSON.parse(localStorage.getItem(storeKey) ?? "{}") as Record<string, boolean>);
    } catch {
      return {};
    }
  });
  const toggle = (k: string, v: boolean) =>
    setDone((d) => {
      const next = { ...d, [k]: v };
      try {
        localStorage.setItem(storeKey, JSON.stringify(next));
      } catch {
        /* private mode: the ticks last for this visit */
      }
      return next;
    });
  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => toast.success(c.copied)).catch(() => undefined);
  const shown = KEYS.filter((k) => answers[k].trim());
  return (
    <section className="flex flex-col gap-3 rounded-v2-md bg-v2-surface-2 p-4" aria-label={c.title}>
      <div>
        <h3 className="v2-label">🦉 {c.title}</h3>
        <p className="v2-meta">{c.intro}</p>
      </div>
      {shown.map((k) => (
        <div key={k} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="v2-label">{c.answers[k]}</span>
            <Button size="sm" variant="ghost" onClick={() => copy(answers[k])} aria-label={`${c.copy}: ${c.answers[k]}`}>
              <Copy aria-hidden /> {c.copy}
            </Button>
          </div>
          <p className="v2-body whitespace-pre-wrap">{answers[k]}</p>
        </div>
      ))}
      <div className="flex flex-col gap-2 border-t border-v2-border pt-3">
        <span className="v2-label">{c.checklist}</span>
        {CHECKS.map((k) => (
          <Checkbox key={k} label={c[k]} checked={!!done[k]} onCheckedChange={(v) => toggle(k, v === true)} />
        ))}
      </div>
    </section>
  );
}
