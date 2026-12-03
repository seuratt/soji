/**
 * Copy for the public SOJI Pro page (/pro). Spec: docs/ESPECIFICACAO_SOJI_PRO_PROMO_2026-11-12.md.
 * Facts must match the app: entitlements.ts (free vs paid), ai/quota.ts (one pool: 10 AI uses a week, every kind), copy-weekly.ts (Monday 08:00,
 * up to ten compatible jobs, with materials shown after validation), copy-billing.ts (7 free days).
 */

import enJson from "./i18n/en.json";
import pt from "./i18n/pt.json";
import es from "./i18n/es.json";
import fr from "./i18n/fr.json";
import de from "./i18n/de.json";
import it from "./i18n/it.json";
import hi from "./i18n/hi.json";

type Pillar = { key: string; shots: string[]; shotAlts: string[]; eyebrow: string; title: string; titleSerif: string; body: string; points: string[] };
type Row = { label: string; free: string | boolean; pro: string | boolean };

/** English is the reference shape; every language lives in i18n/<locale>.json (copy.test.ts checks keys and placeholders). */
export type ProCopy = Omit<typeof enJson, "pillars" | "compare"> & { pillars: Pillar[]; compare: Omit<(typeof enJson)["compare"], "rows"> & { rows: Row[] } };
export const en = enJson as ProCopy;

export const PRO_COPY: Record<string, ProCopy> = { en, pt: pt as ProCopy, es: es as ProCopy, fr: fr as ProCopy, de: de as ProCopy, it: it as ProCopy, hi: hi as ProCopy };

function dropEarly(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => !JSON.stringify(x).includes("{days}")).map(dropEarly);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dropEarly(x)]));
  return v;
}

/** Copy for a language with the SOJI Pro early-access days filled in (`{days}`); with 0 days those lines are left out. */
export const proCopy = (locale: string, days = 3): ProCopy => {
  const base = PRO_COPY[locale] ?? en;
  if (days > 0) return JSON.parse(JSON.stringify(base).replaceAll("{days}", String(days))) as ProCopy;
  // Early access off: the "all SOJI jobs" row keeps its place with the plain wording; other early-access lines are dropped.
  const c = JSON.parse(JSON.stringify(base)) as ProCopy;
  c.compare.rows[0] = { ...c.compare.rows[0], free: c.compare.freeNoEarly, pro: c.compare.proNoEarly };
  return dropEarly(c) as ProCopy;
};
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`));
