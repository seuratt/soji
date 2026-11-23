import en from "@/messages/cv/en.json";
import pt from "@/messages/cv/pt.json";
import es from "@/messages/cv/es.json";
import examples from "./examples.json";
import { cvLocale } from "./constants";

export type CvMessages = typeof en;
const ALL: Record<string, CvMessages> = { en, pt, es } as Record<string, CvMessages>;

/** Server-side access to the CV texts (emails, admin) without the request-scoped next-intl runtime. */
export const cvMessages = (locale: string): CvMessages => ALL[cvLocale(locale)];

export const fill = (s: string, vars: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

export type RuleText = { title: string; why: string; fix: string };
export function ruleText(locale: string, id: string, variant?: string): (RuleText & { example?: string }) | null {
  const rules = cvMessages(locale).cvRules as Record<string, RuleText>;
  const r = (variant && rules[`${id}:${variant}`]) || rules[id];
  if (!r) return null;
  return { ...r, example: (examples as Record<string, string>)[id] };
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
