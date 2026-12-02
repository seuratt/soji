"use client";

import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";

type Option = { slug: string; iso: string; label: string };

/**
 * Country select of "Can I apply from…?" (SEO-28). The page is the same for everyone; after it loads, the browser asks
 * /api/geo-country once to pre-select the visitor's country (nothing is stored). Choosing opens the static country page (`base` without the locale prefix: the i18n router adds it).
 */
export function CountryPicker({ options, base, label, go }: { options: Option[]; base: string; label: string; go: string }) {
  const router = useRouter();
  const [slug, setSlug] = useState(options[0]?.slug ?? "");
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/geo-country", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { country: string | null } | null) => {
        const hit = d?.country ? options.find((o) => o.iso === d.country) : undefined;
        if (hit) setSlug(hit.slug);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [options]);
  return (
    <form
      className="flex max-w-xl flex-col gap-2.5 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (slug) router.push(`${base}/${slug}`);
      }}
    >
      <label htmlFor="cia-country" className="sr-only">{label}</label>
      <select id="cia-country" value={slug} onChange={(e) => setSlug(e.target.value)}
        className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3 text-sm text-text focus:border-accent/60 focus:outline-none">
        {options.map((o) => <option key={o.slug} value={o.slug}>{o.label}</option>)}
      </select>
      <button type="submit" className="shrink-0 rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white hover:opacity-90">{go}</button>
    </form>
  );
}
