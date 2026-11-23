"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Trophy, X } from "lucide-react";

/** Shown on the page you land on after finishing a step or a module. The `?done=` flag is removed from the address so a refresh does not repeat it. */
export function CompletionNotice({ kind, title, body, dismiss }: { kind: "step" | "module"; title: string; body?: string; dismiss: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("done")) {
      url.searchParams.delete("done");
      url.searchParams.delete("from");
      window.history.replaceState(null, "", url.pathname + (url.search || "") + url.hash);
    }
    if (kind === "step") {
      const t = setTimeout(() => setOpen(false), 4000);
      return () => clearTimeout(t);
    }
  }, [kind]);
  if (!open) return null;
  const Icon = kind === "module" ? Trophy : CheckCircle2;
  return (
    <div role="status" className={`mb-5 flex items-start gap-3 rounded-2xl border p-4 ${kind === "module" ? "border-success/40 bg-success/10" : "border-success/30 bg-success/5"}`}>
      <Icon className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text">{title}</p>
        {body && <p className="mt-0.5 text-sm text-text-muted">{body}</p>}
      </div>
      <button type="button" onClick={() => setOpen(false)} aria-label={dismiss} className="grid size-8 shrink-0 place-items-center rounded-full text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"><X className="size-4" aria-hidden /></button>
    </div>
  );
}
