import "server-only";
import { appLocale, appPath } from "@/lib/app/copy";
import { localizedPath } from "@/lib/seo";
import { getSiteNumbers } from "@/lib/site-numbers";
import { MIN_COMPANIES, proSiteStats } from "@/lib/pro/site-stats";
import { regionOfCountry } from "@/lib/tech-jobs/classify";
import { MAP_ORIGINS, QUIZ_FIELDS, QUIZ_ORIGINS, defaultOrigin, perDay, proMap, proPrice, proRoles } from "@/lib/pro/v3-data";
import en from "@/lib/pro/i18n/v3/en.json";
import pt from "@/lib/pro/i18n/v3/pt.json";
import es from "@/lib/pro/i18n/v3/es.json";
import fr from "@/lib/pro/i18n/v3/fr.json";
import de from "@/lib/pro/i18n/v3/de.json";
import it from "@/lib/pro/i18n/v3/it.json";
import hi from "@/lib/pro/i18n/v3/hi.json";
import { fillTemplate, type ProofCell } from "./fill";
import { ONDA_B_PRICE } from "@/lib/pro/onda-b";
import { ondaBBills, ondaBV3Copy, ondaBV3Html } from "./onda-b-v3";
import { PRO_V3_TEMPLATE } from "./template";
import { lettersV3Copy } from "./letters-v3";
import { pickerModel } from "@/components/pricing/plan-model";
import { pickerCopy } from "@/components/pricing/picker-copy";
import { proPickerHtml, withHeroGrain, withPlanPicker } from "@/components/pricing/pro-picker-html";
import type { ProV3Copy, ProV3Payload } from "./types";

const COPY: Record<string, ProV3Copy> = { en, pt, es, fr, de, it, hi } as Record<string, ProV3Copy>;
export const proV3Copy = (locale: string): ProV3Copy => COPY[locale] ?? en;

const INTL: Record<string, string> = { en: "en-GB", pt: "pt-PT", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", hi: "hi-IN" };

/**
 * Onda B (2026-12-13): `ondaB` set → one price for every country (no regional), the old price struck through, a 3-months tab,
 * the 7-day pass card, no free week in the copy (hero, terms, FAQ, free plan list).
 */
export async function buildProV3(locale: string, ipCountry: string | null, regional: boolean, ondaB: { anchor: boolean } | null = null, letters = false) {
  const intl = INTL[locale] ?? "en-GB";
  const base = ondaB ? ondaBV3Copy(proV3Copy(locale), locale, ondaB.anchor) : proV3Copy(locale);
  // Part 2 (prep_letters on, Pedro 16/12): "CV melhorado + carta e mensagem por vaga" instead of a CV tailored to each role.
  const copy = letters ? lettersV3Copy(base, locale) : base;
  const origin = defaultOrigin(ipCountry, locale);
  const [roles, map, numbers, site] = await Promise.all([
    proRoles(locale).catch(() => ({})),
    proMap().catch(() => null),
    getSiteNumbers().catch(() => null),
    proSiteStats().catch(() => ({ companies: 0, recent: 0 })),
  ]);
  const price = ondaB ? { month: ONDA_B_PRICE.month, year: ONDA_B_PRICE.year } : proPrice(regional);
  const pd = perDay(price);
  const money = (cents: number, digits: number) => new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
  const regionFor: Record<string, number> = {};
  for (const o of MAP_ORIGINS) {
    const r = regionOfCountry(o);
    regionFor[o] = (r && map?.regions[r]) || map?.regions.WW || 0;
  }
  const empty = { tech: [], ai: [], support: [], data: [] };
  const own = (roles as ProV3Payload["roles"])[origin] ?? empty;
  const payload: ProV3Payload = {
    locale,
    intl,
    copy,
    origin,
    quiz: [...QUIZ_ORIGINS],
    mapOrigins: [...MAP_ORIGINS],
    fields: [...QUIZ_FIELDS],
    roles: roles as ProV3Payload["roles"],
    heroRows: [...own.tech, ...own.ai, ...own.support].slice(0, 2),
    sitePrefix: localizedPath(locale, "").replace(/\/$/, ""),
    appPrefix: appPath(appLocale(locale)),
    price: { month: money(price.month, 0), year: money(price.year, 0), monthDay: money(pd.monthDay, 2), yearDay: money(pd.yearDay, 2), yearMonth: money(pd.yearMonth, 2) },
    numbers: { total: numbers?.total ?? 0 },
    map: { countries: map?.countries ?? [], regionFor },
    updated: new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", timeZone: "Europe/Lisbon" }).format(numbers ? new Date(numbers.at) : new Date()),
  };
  // Proof row: only real, non-zero figures (companies only from MIN_COMPANIES up, the /pro rule).
  const proof: ProofCell[] = [
    ...(site.recent > 0 ? [{ n: site.recent, key: "pr.new" as const, plus: true }] : []),
    ...(site.companies >= MIN_COMPANIES ? [{ n: site.companies, key: "pr.co" as const, plus: true }] : []),
    ...(payload.numbers.total > 0 ? [{ n: payload.numbers.total, key: "pr.pt" as const }] : []),
  ];
  if (ondaB) payload.bills = ondaBBills(locale, intl, ondaB.anchor, copy);
  let html = fillTemplate(PRO_V3_TEMPLATE, payload, proof);
  if (ondaB) {
    html = ondaBV3Html(html, locale, intl, ondaB.anchor);
    // Pedro 2026-12-13: OpenBot-style picker (period switch, rows with corner brackets, summary, terms box) in place of the cards.
    const pc = pickerCopy(locale);
    html = withPlanPicker(html, proPickerHtml(pickerModel({ locale, intl, anchor: ondaB.anchor, copy: pc }), pc, { locale, appPrefix: payload.appPrefix }));
  }
  html = withHeroGrain(html);
  // No snapshot (Worldwide off or unreadable): the map section is left out rather than drawn empty.
  if (!payload.map.countries.length) html = html.replace(/<section class="s" id="map">[\s\S]*?<\/section>/, "");
  if (!proof.length) html = html.replace(/<section class="proof">[\s\S]*?<\/section>/, "");
  return { html, payload, price, copy, updatedAt: numbers?.at ?? new Date().toISOString() };
}
