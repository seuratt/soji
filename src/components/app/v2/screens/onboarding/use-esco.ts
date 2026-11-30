"use client";

import * as React from "react";
import { escoAreaSearch, escoSearch, escoTypedHint } from "@/app/actions/app-esco";
import type { EscoItem } from "@/lib/app/esco-search";

/**
 * APP-550 · Debounced ESCO search for a Combobox (server search: pass `filter={false}`). Only the answer to the current
 * query counts; fewer than 2 letters → no request and no options. While a new answer is on its way the previous options
 * stay (no flicker) and `loading` is true.
 */
export function useEscoSearch(kind: "occupation" | "skill" | "area", text: string, locale: string, delay = 200): { items: EscoItem[]; loading: boolean } {
  const q = text.trim();
  const [res, setRes] = React.useState<{ q: string; items: EscoItem[] }>({ q: "", items: [] });
  React.useEffect(() => {
    if (q.length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      (kind === "area" ? escoAreaSearch(q, locale) : escoSearch(kind, q, locale))
        .then((items) => live && setRes({ q, items }))
        .catch(() => live && setRes({ q, items: [] }));
    }, delay);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [kind, q, locale, delay]);
  if (q.length < 2) return { items: [], loading: false };
  return { items: res.items, loading: res.q !== q };
}

/**
 * APP-551 round 4 · For a profession left as free text (`active`: no ESCO pick), how it is searched: the English word used
 * for English postings, or none. Debounced; null while typing or when inactive (no note).
 */
export function useTypedHint(text: string, active: boolean, delay = 500): { en: string | null; concept: boolean } | null {
  const q = text.trim();
  const [res, setRes] = React.useState<{ q: string; v: { en: string | null; concept: boolean } } | null>(null);
  React.useEffect(() => {
    if (!active || q.length < 2) return;
    let live = true;
    const t = setTimeout(() => {
      escoTypedHint(q)
        .then((v) => live && setRes({ q, v }))
        .catch(() => live && setRes(null));
    }, delay);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, active, delay]);
  if (!active || q.length < 2 || !res || res.q !== q) return null;
  return res.v;
}
