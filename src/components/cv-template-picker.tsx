"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveCvTemplate } from "@/app/actions/cv-rebuild";
import { track } from "@/lib/track";

export type TemplateLabels = { title: string; intro: string; names: Record<string, string>; hints: Record<string, string>; preview: string; use: string; current: string; error: string };

/** Three one-column layouts with the same text and structure. "Preview" opens the person's own CV in that layout; "Use" makes it the one that downloads. */
export function CvTemplatePicker({ token, current, labels, previewBase }: { token: string; current: string; labels: TemplateLabels; previewBase: string }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(current);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  return (
    <section aria-labelledby="template-title" className="rounded-2xl border border-surface-border bg-surface p-5 sm:p-6">
      <h2 id="template-title" className="font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.intro}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {["classic", "compact", "modern"].map((t) => (
          <li key={t} className={`rounded-xl border p-3 ${chosen === t ? "border-accent-strong bg-accent-soft" : "border-line"}`}>
            <p className="font-medium text-text">{labels.names[t]}{chosen === t && <span className="ml-2 text-xs font-semibold text-accent-strong">{labels.current}</span>}</p>
            <p className="mt-1 text-xs text-text-muted">{labels.hints[t]}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`${previewBase}?template=${t}&inline=1`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04]">{labels.preview}</a>
              {chosen !== t && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      setError(false);
                      const r = await saveCvTemplate(token, t);
                      if (!r.ok) return setError(true);
                      track("cv_template", { template: t });
                      setChosen(t);
                      router.refresh();
                    })
                  }
                  className="inline-flex min-h-11 items-center rounded-full bg-accent-button px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {labels.use}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{labels.error}</p>}
    </section>
  );
}
