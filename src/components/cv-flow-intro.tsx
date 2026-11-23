"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";
import { CvFlowUpload, type UploadLabels } from "@/components/cv-flow-upload";
import { track } from "@/lib/track";

type Note = { title: string; body: string; points?: string[] };

export type IntroLabels = {
  notes: { next: Note };
  uploadTitle: string;
  cont: string;
  skip: string;
  back: string;
  close: string;
  progress: string;
};

type Item = { type: "note"; n: Note } | { type: "upload" };

/** Before the upload: one screen that says what we do with the CV, then the upload itself. */
export function CvFlowIntro({ labels, upload, countries, locale, src, enabled }: { labels: IntroLabels; upload: UploadLabels; countries: { code: string; name: string }[]; locale: string; src: string; enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setI] = useState(0);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const items: Item[] = [
    { type: "note", n: labels.notes.next },
    { type: "upload" },
  ];
  // "Skip the questions" opens at a step past the end; it lands on the upload.
  const i = Math.min(step, items.length - 1);
  const item = items[i];

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => {
      opener.current = document.activeElement as HTMLElement | null;
      const placement = String((e as CustomEvent).detail ?? "");
      track("cv_flow_intro_open", { placement });
      setI(placement === "hero_skip" ? Number.MAX_SAFE_INTEGER : 0);
      setOpen(true);
    };
    window.addEventListener("cv:open-wizard", onOpen);
    return () => window.removeEventListener("cv:open-wizard", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (open) panel.current?.scrollTo({ top: 0 });
  }, [i, open]);

  if (!open) return null;

  const go = (n: number) => {
    setDir(n < i ? "back" : "fwd");
    setI(n);
  };
  const pct = Math.round(((i + 1) / items.length) * 100);

  // In the body, so no animated ancestor on the landing can become its containing block.
  return createPortal(
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={labels.uploadTitle} className="cv-dialog-in fixed inset-0 z-50 overflow-y-auto bg-paper outline-none">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pb-8 pt-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => (i > 0 ? go(i - 1) : close())} aria-label={i > 0 ? labels.back : labels.close} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text">
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={labels.progress} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <button type="button" onClick={close} aria-label={labels.close} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-white/[0.06] hover:text-text">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div key={i} className={`${dir === "back" ? "cv-step-back" : "cv-step-in"} flex flex-1 flex-col pt-8 sm:pt-12`}>
          {item.type === "note" && (
            <div className="flex-1">
              <h2 className="font-display text-3xl font-semibold leading-tight text-text sm:text-4xl"><span aria-hidden className="cv-pop mr-2 inline-block">🧭</span>{item.n.title}</h2>
              <p className="mt-4 text-lg text-text">{item.n.body}</p>
              {item.n.points && (
                <ul className="mt-6 space-y-3 rounded-3xl bg-surface p-5">
                  {item.n.points.map((p, n) => (
                    <li key={p} style={{ "--i": n } as React.CSSProperties} className="cv-rise flex items-start gap-3 text-base text-text">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-lg">{["📊", "🛠️", "🆓"][n] ?? "✅"}</span>
                      <span className="pt-1">{p}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {item.type === "upload" && (
            <div className="flex-1">
              <h2 className="font-display mb-6 text-3xl font-semibold leading-tight text-text sm:text-4xl">{labels.uploadTitle}</h2>
              <CvFlowUpload enabled={enabled} locale={locale} src={src} countries={countries} labels={upload} />
            </div>
          )}

          {item.type !== "upload" && (
            <div className="sticky bottom-0 -mx-4 mt-8 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-2 pt-6 sm:mx-0 sm:px-0">
              <button type="button" onClick={() => go(i + 1)} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent-button px-8 text-base font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {labels.cont}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
