import type en from "@/lib/pro/i18n/v3/en.json";
import type { ProRole, QuizField } from "@/lib/pro/v3-data";

export type ProV3Copy = typeof en;

/** Everything the /pro v3 page sends to the browser (src/components/pro/v3/runtime.ts). */
export type ProV3Payload = {
  locale: string;
  /** Intl locale for numbers, currency and country names. */
  intl: string;
  copy: ProV3Copy;
  origin: string;
  quiz: string[];
  mapOrigins: string[];
  fields: QuizField[];
  /** Up to 4 open roles per (country, field); `href` is a site path without the language prefix. */
  roles: Record<string, Record<QuizField, ProRole[]>>;
  /** Hero list rows 2–3: open roles for the default country. */
  heroRows: ProRole[];
  /** "" for English, "/pt" etc. */
  sitePrefix: string;
  /** "/app" or "/pt/app" (the App speaks EN/PT/ES). */
  appPrefix: string;
  price: { month: string; year: string; monthDay: string; yearDay: string; yearMonth: string };
  /**
   * Onda B: what each tab of the Pro card shows (m = monthly, q = 3 months, y = yearly): the price, its unit, the line under it,
   * the old price struck through (null = none) and the sign-up link. Absent = the old monthly/yearly toggle.
   */
  bills?: Record<"m" | "q" | "y", { price: string; unit: string; day: string; was: string | null; wasLabel: string | null; link: string }>;
  numbers: { total: number };
  map: { countries: { code: string; n: number }[]; regionFor: Record<string, number> };
  /** Date of the snapshot, written for the page language. */
  updated: string;
};
