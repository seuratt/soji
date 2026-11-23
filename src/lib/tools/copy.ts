/**
 * Copy for the free public tools (/tools, spec docs/ESPECIFICACAO_FEATURES_LANCAMENTO_2026-11-18.md). English is the reference
 * shape; every site language lives in i18n/<locale>.json (copy.test.ts checks keys and placeholders).
 */
import en from "./i18n/en.json";
import pt from "./i18n/pt.json";
import es from "./i18n/es.json";
import fr from "./i18n/fr.json";
import de from "./i18n/de.json";
import it from "./i18n/it.json";
import hi from "./i18n/hi.json";

export type ToolsCopy = typeof en;
export const TOOLS_COPY: Record<string, ToolsCopy> = { en, pt, es, fr, de, it, hi };
export const toolsCopy = (locale: string): ToolsCopy => TOOLS_COPY[locale] ?? en;

/** The app is in EN/PT/ES; the other languages read the English tools inside the app. */
export const appToolsCopy = (appLocale: string): ToolsCopy => TOOLS_COPY[appLocale] ?? en;
