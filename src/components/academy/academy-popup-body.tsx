"use client";

import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/track";
import { POPUP_COPY } from "@/lib/academy/copy-sales";
import { academyLocale } from "@/lib/academy/locale";

/** The Academy popup. Shown only in context (a blog article about AI work), never on top of another popup: there is one slot per visit. */
export function AcademyPopupBody({ locale, src, onClose }: { locale: string; src: string; onClose: (clicked: boolean) => void }) {
  const c = POPUP_COPY[academyLocale(locale)];
  return (
    <div>
      <span className="inline-flex rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">{c.badge}</span>
      <h2 id="academy-popup-title" className="font-display mt-3 pr-8 text-2xl font-semibold leading-tight text-text sm:text-3xl">{c.title}</h2>
      <p className="mt-3 text-text-muted">{c.body}</p>
      <ul className="mt-5 space-y-2 text-sm text-text-muted">
        {c.b.map((x) => (
          <li key={x} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden /><span>{x}</span></li>
        ))}
      </ul>
      <Link href={`/academy?src=${encodeURIComponent(`popup-${src}`)}`} onClick={() => { track("academy_popup_click", { src }); onClose(true); }} className="mt-6 block w-full rounded-xl bg-accent-button px-5 py-3.5 text-center text-base font-semibold text-white transition-colors hover:opacity-90">{c.cta}</Link>
      <button type="button" onClick={() => onClose(false)} className="mt-2 min-h-11 w-full text-center text-sm text-text-muted underline hover:text-text">{c.notNow}</button>
      <p className="mt-4 text-xs leading-relaxed text-text-muted">{c.legal}</p>
    </div>
  );
}
