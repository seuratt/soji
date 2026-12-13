import { appLocale, appPath } from "@/lib/app/copy";
import { ONDA_B_PRICE, eur, perMonth, wasPrice } from "@/lib/pro/onda-b";
import { fillB, ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";
import type { ProV3Copy, ProV3Payload } from "./types";

/**
 * /pro v3 with Onda B (2026-12-13): the copy without the free week, the tabs of the Pro card with the old price struck through
 * (29 € → 19 € a month, 87 € → 45 € for 3 months, 290 € → 190 € a year), and the 7-day pass card (no old price: it is new).
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function ondaBV3Copy(base: ProV3Copy, locale: string, anchor: boolean): ProV3Copy {
  const b = ondaBSiteCopy(locale);
  const copy = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(b.v3)) copy[k] = withPrices(v, locale, anchor);
  // The free-week question becomes "Is there a free trial?" (no: the pass and the 14-day refund).
  const fq = [...base.fq] as [string, string][];
  if (fq.length > 2) fq[2] = [b.fqTrial[0], withPrices(b.fqTrial[1], locale, anchor)];
  copy.fq = fq;
  copy["pc.fl"] = b.freeList;
  return copy as ProV3Copy;
}

export function ondaBBills(locale: string, intl: string, anchor: boolean, copy: ProV3Copy): NonNullable<ProV3Payload["bills"]> {
  const b = ondaBSiteCopy(locale);
  const money = (c: number) => eur(c, intl);
  const was = (p: "month" | "quarter" | "year") => {
    const w = wasPrice(p, anchor);
    return w ? money(w) : null;
  };
  const label = (p: "month" | "quarter" | "year") => {
    const w = was(p);
    return w ? fillB(b.was, { was: w }) : null;
  };
  const day = (cents: number) => new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
  return {
    m: { price: money(ONDA_B_PRICE.month), unit: copy["pc.month"], day: copy["pc.dm"].replace(/\{day\}/g, day(Math.round(ONDA_B_PRICE.month / 30))), was: was("month"), wasLabel: label("month"), link: "reg:pro_monthly" },
    q: { price: money(ONDA_B_PRICE.quarter), unit: b.plans.quarter.unit, day: fillB(b.plans.quarter.note, { perMonth: money(perMonth("quarter")!) }), was: was("quarter"), wasLabel: label("quarter"), link: "reg:pro_quarterly" },
    y: {
      price: money(ONDA_B_PRICE.year),
      unit: copy["pc.year"],
      day: copy["pc.dy"].replace(/\{day\}/g, day(Math.round(ONDA_B_PRICE.year / 365))).replace(/\{month\}/g, day(Math.round(ONDA_B_PRICE.year / 12))),
      was: was("year"),
      wasLabel: label("year"),
      link: "reg:pro_yearly&plan=yearly",
    },
  };
}

export function ondaBV3Html(html: string, locale: string, intl: string, anchor: boolean): string {
  const b = ondaBSiteCopy(locale);
  const wasMonth = wasPrice("month", anchor);
  const reg = `${appPath(appLocale(locale))}/register?src=pro_pass`;
  let out = html
    // The 3-months tab between monthly and yearly.
    .replace('<button aria-pressed="false" data-bill="y">', `<button aria-pressed="false" data-bill="q"><span>${esc(b.quarterTab)}</span></button><button aria-pressed="false" data-bill="y">`)
    // The old monthly price struck through before the Pro card's price (the script keeps it in step with the tab).
    .replace('<b class="num" id="proP">', `<s class="was" id="proW"${wasMonth ? "" : " hidden"}><span class="sr">${esc(wasMonth ? fillB(b.was, { was: eur(wasMonth, intl) }) : "")}</span><span aria-hidden="true">${wasMonth ? esc(eur(wasMonth, intl)) : ""}</span></s><b class="num" id="proP">`)
    .replace('<div class="plans">', '<div class="plans b3">');
  // The 7-day pass card, after the Pro card.
  const card = `<div class="plan in"><h3>${esc(b.passCard.title)}</h3><div class="pr"><b class="num">${esc(eur(ONDA_B_PRICE.pass, intl))}</b><span>${esc(b.plans.pass.unit)}</span></div><p class="pday">${esc(b.plans.pass.note)}</p><p class="ds">${esc(b.passCard.desc)}</p><a class="btn btn-g" href="${reg}" data-link="reg:pro_pass">${esc(b.passCard.cta)}</a></div>`;
  const terms = out.indexOf('<p class="terms">');
  const close = terms > 0 ? out.lastIndexOf("</div>", terms) : -1;
  if (close > 0) out = out.slice(0, close) + card + out.slice(close);
  return out;
}
