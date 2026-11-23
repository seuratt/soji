import en from "@/messages/cv/en.json";
import pt from "@/messages/cv/pt.json";
import es from "@/messages/cv/es.json";
import type { AppLocale } from "./copy";

/** Role-type and professional-field labels, reused from the CV Review wizard copy so both products say the same thing. */
const ALL = { en, pt, es } as unknown as Record<AppLocale, { cv: { wizard: { roles: Record<string, string> }; fields: Record<string, string> } }>;

export function roleLabels(l: AppLocale) {
  const m = ALL[l].cv;
  return { roles: m.wizard.roles, fields: m.fields };
}
