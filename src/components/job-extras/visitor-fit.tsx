"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { TextArrow } from "@/components/text-arrow";
import { getPickedCountry, subscribePickedCountry } from "@/lib/job-match/client-store";
import type { JobSection } from "@/lib/job-extras/similar";

type Fit = { country: string | null; verdict: "yes" | "no" | null; similar: { section: JobSection; path: string; title: string; company: string }[] };
type Copy = { yes: string; no: string; similar: string; sections: Record<JobSection, string>; countryLink?: string };

function countryLabel(code: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * The personal part of "Can I apply?": asks /api/jobs/fit, which reads the visitor's country from the host's geo header for
 * this answer only (nothing is stored, no cookie). Without a known country, or on any error, it shows nothing.
 */
/** `countryPages` (ISO → slug) and `countryBase` link the visitor's country page of the "Can I apply from…?" tool (SEO-28). */
export function VisitorFit({ section, slug, locale, copy, countryPages, countryBase }: { section: JobSection; slug: string; locale: string; copy: Copy; countryPages?: Record<string, string>; countryBase?: string }) {
  const [fit, setFit] = useState<Fit | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/jobs/fit?k=${section}&s=${encodeURIComponent(slug)}&l=${locale}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Fit | null) => setFit(d?.country ? d : null))
      .catch(() => {});
    return () => ctrl.abort();
  }, [section, slug, locale]);

  // The match card on this page answers for the country the visitor picked there: once it differs from the geo guess, this
  // block steps aside, so the page never shows two different countries.
  const picked = useSyncExternalStore(subscribePickedCountry, getPickedCountry, () => "");
  if (!fit?.country || (picked && picked !== fit.country)) return null;
  const name = countryLabel(fit.country, locale);
  const prefix = locale === "en" ? "" : `/${locale}`;
  return (
    <>
      {fit.verdict && <p className="mt-2 text-sm font-medium text-text">{(fit.verdict === "yes" ? copy.yes : copy.no).replace("{country}", name)}</p>}
      {copy.countryLink && countryBase && countryPages?.[fit.country] && (
        <p className="mt-2 text-sm"><a href={`${prefix}${countryBase}/${countryPages[fit.country]}`} className="font-medium text-accent-strong hover:underline">{copy.countryLink.replace("{country}", name)}<TextArrow className="ml-1.5" /></a></p>
      )}
      {fit.similar.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-text">{copy.similar.replace("{country}", name)}</h3>
          <ul className="mt-2 space-y-2">
            {fit.similar.map((s) => (
              <li key={s.path} className="text-sm">
                <a href={`${prefix}${s.path}`} className="font-medium text-accent-strong hover:underline">{s.title}</a>
                <span className="text-text-muted"> · {s.company} · {copy.sections[s.section]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
