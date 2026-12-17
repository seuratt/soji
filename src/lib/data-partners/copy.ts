import en from "./i18n/en.json";
import pt from "./i18n/pt.json";
import es from "./i18n/es.json";
import fr from "./i18n/fr.json";
import de from "./i18n/de.json";
import it from "./i18n/it.json";
import hi from "./i18n/hi.json";
import pEn from "./i18n/privacy.en.json";
import pPt from "./i18n/privacy.pt.json";
import pEs from "./i18n/privacy.es.json";
import pFr from "./i18n/privacy.fr.json";
import pDe from "./i18n/privacy.de.json";
import pIt from "./i18n/privacy.it.json";
import pHi from "./i18n/privacy.hi.json";

/** /data-partners copy. English is the source; the other six are machine translations with no human review (Pedro, 2026-12-17). */
export type DpCopy = typeof en;
const COPY: Record<string, DpCopy> = { en, pt, es, fr, de, it, hi } as Record<string, DpCopy>;
export const dpCopy = (locale: string): DpCopy => COPY[locale] ?? en;

/** The "Data Partners (companies)" section of /privacy, one string per paragraph ("## " = heading). */
const PRIVACY: Record<string, string[]> = { en: pEn, pt: pPt, es: pEs, fr: pFr, de: pDe, it: pIt, hi: pHi };
export const dpPrivacy = (locale: string): string[] => PRIVACY[locale] ?? pEn;

export const DP_INTL: Record<string, string> = { en: "en-US", pt: "pt-PT", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", hi: "hi-IN" };

/** "$100K–$3M+" / "$8–10" in the page language (compact USD; the partner publishes dollars). */
export function formatRange(locale: string, min: number, max: number, plus: boolean): string {
  const intl = DP_INTL[locale] ?? "en-US";
  const compact = min >= 1000;
  const f = new Intl.NumberFormat(intl, { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: compact ? 1 : 0, ...(compact ? { notation: "compact" as const } : {}) });
  return `${f.format(min)}–${f.format(max)}${plus ? "+" : ""}`;
}
