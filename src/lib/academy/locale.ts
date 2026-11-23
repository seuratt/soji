import { cvLocale, type CvLocale } from "@/lib/cv/constants";

export type AcademyLocale = CvLocale; // en | pt | es: the course exists in these three languages; other site languages show English.
export const academyLocale = (l: string | null | undefined): AcademyLocale => cvLocale(l);
/** The same rule as the CV Review: English has no prefix. */
export const academyPath = (locale: string, p: string) => (locale === "en" ? p : `/${locale}${p}`);
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
