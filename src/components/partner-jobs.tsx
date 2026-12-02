"use client";

import { useEffect, useRef, useState } from "react";
import type { PartnerJob, PartnerName } from "@/lib/partner-jobs/jobs";

const NAME: Record<PartnerName, string> = { jooble: "Jooble", careerjet: "Careerjet" };

/** Block copy: EN/PT/ES written, FR/DE/IT/HI translated from EN (team brief rule 7). */
const COPY: Record<string, { title: string; note: (p: string) => string; via: (p: string) => string }> = {
  en: { title: "More roles from our partners", note: (p) => `Listed by ${p}, not checked by SOJI. Links open ${p}; SOJI may be paid when you click.`, via: (p) => `via ${p}` },
  pt: { title: "Mais vagas dos nossos parceiros", note: (p) => `Vagas listadas pelo ${p}, não verificadas pela SOJI. Os links abrem o ${p}; a SOJI pode ser paga quando clicas.`, via: (p) => `via ${p}` },
  es: { title: "Más empleos de nuestros socios", note: (p) => `Empleos publicados por ${p}, no revisados por SOJI. Los enlaces abren ${p}; SOJI puede recibir un pago cuando haces clic.`, via: (p) => `vía ${p}` },
  fr: { title: "Plus d'offres de nos partenaires", note: (p) => `Offres publiées par ${p}, non vérifiées par SOJI. Les liens ouvrent ${p} ; SOJI peut être rémunéré lorsque vous cliquez.`, via: (p) => `via ${p}` },
  de: { title: "Weitere Stellen unserer Partner", note: (p) => `Gelistet von ${p}, nicht von SOJI geprüft. Links öffnen ${p}; SOJI kann für Klicks bezahlt werden.`, via: (p) => `über ${p}` },
  it: { title: "Altre offerte dai nostri partner", note: (p) => `Pubblicate da ${p}, non verificate da SOJI. I link aprono ${p}; SOJI può essere pagata quando fai clic.`, via: (p) => `tramite ${p}` },
  hi: { title: "हमारे पार्टनर्स से और नौकरियाँ", note: (p) => `${p} द्वारा सूचीबद्ध, SOJI द्वारा जाँची नहीं गईं। लिंक ${p} खोलते हैं; क्लिक करने पर SOJI को भुगतान मिल सकता है।`, via: (p) => `${p} के ज़रिए` },
};

/**
 * Partner roles under a Worldwide search (src/lib/partner-jobs/jobs.ts). Asked for only when the block comes into view, so the page
 * renders and caches as before; nothing shows when the partner has no roles or is unavailable. Links are sponsored and nofollow:
 * these roles are the partner's, not SOJI pages.
 */
export function PartnerJobs({ q, loc, country, locale }: { q: string; loc: string; country: string; locale: string }) {
  const ref = useRef<HTMLElement>(null);
  const [data, setData] = useState<{ via: PartnerName | null; jobs: PartnerJob[] } | null>(null);
  const c = COPY[locale] ?? COPY.en;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const qs = new URLSearchParams({ q, loc, country, locale });
      fetch(`/api/partner-jobs?${qs}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!cancelled && d) setData(d); })
        .catch(() => {});
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); };
  }, [q, loc, country, locale]);

  const via = data?.via;
  return (
    <section ref={ref} aria-label={c.title} className={data?.jobs.length ? "mt-12" : undefined}>
      {via && data && data.jobs.length > 0 && (
        <>
          <h2 className="font-display text-xl font-semibold text-text">{c.title}</h2>
          <p className="mt-1 text-sm text-text-muted">{c.note(NAME[via])}</p>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.jobs.map((j) => (
              <li key={j.url} className="relative rounded-2xl border border-surface-border bg-surface p-5 transition-colors hover:border-accent/40 hover:bg-surface-hover">
                {j.company && <span className="block text-[13px] font-medium uppercase tracking-wide text-text-muted">{j.company}</span>}
                <h3 className="mt-1 font-semibold leading-snug text-text">
                  <a href={j.url} target="_blank" rel="sponsored nofollow noopener" className="after:absolute after:inset-0 after:content-['']">{j.title}</a>
                </h3>
                {j.snippet && <p className="mt-2 line-clamp-2 text-sm text-text-muted">{j.snippet}</p>}
                <p className="mt-3 flex flex-wrap gap-x-2 text-[13px] text-text-muted">
                  {j.location && <span>{j.location}</span>}
                  {j.salary && <span className="font-medium text-text">· {j.salary}</span>}
                  <span>· {c.via(NAME[via])} ↗</span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
