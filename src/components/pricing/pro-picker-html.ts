import { acceptParts, rowFor, summaryKey, type PickerPeriod, type PickerRow, type Period, type Tier } from "./plan-model";
import { legalHrefs, type PickerCopy } from "./picker-copy";

/**
 * /pro v3 (Onda B): the OpenBot-style plan picker as server HTML, so every price stays in the page markup (SEO/AEO), made
 * interactive by `pro-picker-mount.ts`. Replaces the month/year toggle and the plan cards; everything else on the page is
 * untouched. Links are the same sign-up links the old cards used (`/register?src=pro_monthly` etc.).
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** The sign-up source of each choice: identical to the links of the cards this picker replaces. */
export const PICKER_SRC: Record<Period | "free", string> = {
  free: "pro_free",
  month: "pro_monthly",
  quarter: "pro_quarterly",
  year: "pro_yearly&plan=yearly",
  pass: "pro_pass",
};

export const pickerHref = (appPrefix: string, key: Period | "free") => `${appPrefix}/register?src=${PICKER_SRC[key]}`;

const CHECK = '<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>';

function priceHtml(r: PickerRow): string {
  const was = r.was ? `<s class="pp-was"><span class="sr">${esc(r.wasLabel ?? "")}</span><span aria-hidden="true">${esc(r.was)}</span></s>` : "";
  const save = r.was && r.save ? `<span class="pp-save">${esc(r.save)}</span>` : "";
  return `<span class="pp-price">${was}<b class="num">${esc(r.price)}</b><span class="pp-unit">${esc(r.unit)}</span>${save}</span>`;
}

function rowHtml(p: PickerPeriod, r: PickerRow, href: string, checked: boolean): string {
  return (
    `<label class="pp-row" data-tier="${r.tier}"${checked ? " data-on" : ""}>` +
    `<input class="sr" type="radio" name="pp-row-${p.id}" value="${r.tier}" data-href="${esc(href)}"${checked ? " checked" : ""}>` +
    `<span class="pp-dot" aria-hidden="true"></span>` +
    `<span class="pp-row-main"><b class="pp-row-name">${esc(r.name)}</b><span class="pp-row-note">${esc(r.note)}</span></span>` +
    priceHtml(r) +
    `</label>`
  );
}

function summaryHtml(key: string, r: PickerRow, c: PickerCopy, shown: boolean): string {
  const lines = r.lines.map((l) => `<div class="pp-line${l.tone === "save" ? " pp-line--save" : ""}"><dt>${esc(l.label)}</dt><dd class="num">${esc(l.value)}</dd></div>`).join("");
  const inc = r.includes.map((x) => `<li>${CHECK}<span>${esc(x)}</span></li>`).join("");
  return (
    `<div class="pp-sum-body" data-pp-for="${key}"${shown ? "" : " hidden"}>` +
    `<dl class="pp-lines">${lines}</dl>` +
    `<div class="pp-total"><span>${esc(c.total)}</span><span class="pp-total-v"><b class="num">${esc(r.total.value)}</b><small>${esc(r.total.unit)}</small></span></div>` +
    `<p class="pp-inc-h">${esc(c.included)}</p><ul class="pp-inc">${inc}</ul>` +
    `</div>`
  );
}

export function proPickerHtml(model: PickerPeriod[], c: PickerCopy, i: { locale: string; appPrefix: string; period?: Period; tier?: Tier }): string {
  const period = i.period ?? model[0]?.id ?? "month";
  const tier: Tier = i.tier ?? "paid";
  const legal = legalHrefs(i.locale);
  const a = acceptParts(c.accept);
  const link = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const first = a.termsFirst ? link(legal.terms, c.termsLink) : link(legal.privacy, c.privacyLink);
  const second = a.termsFirst ? link(legal.privacy, c.privacyLink) : link(legal.terms, c.termsLink);
  const accept = `${esc(a.before)}${first}${esc(a.between)}${second}${esc(a.after)}`;

  const seg = model
    .map((p) => `<label class="pp-seg-item"${p.id === period ? " data-on" : ""}><input class="sr" type="radio" name="pp-period" value="${p.id}"${p.id === period ? " checked" : ""}><span>${esc(p.label)}</span></label>`)
    .join("");
  const rows = model
    .map(
      (p) =>
        `<fieldset class="pp-rowset" data-pp-period="${p.id}"${p.id === period ? "" : " hidden"}><legend class="sr">${esc(`${c.plans} · ${p.label}`)}</legend>` +
        p.rows.map((r) => rowHtml(p, r, pickerHref(i.appPrefix, r.tier === "free" ? "free" : r.tier === "pass" ? "pass" : p.id), r === rowFor(p, tier))).join("") +
        `</fieldset>`,
    )
    .join("");
  // One free summary (identical in every period), one paid summary per period (the pass period's is the pass one).
  const free = model[0]?.rows[0];
  const shown = summaryKey(period, tier);
  const sums = [free ? summaryHtml("free", free, c, shown === "free") : "", ...model.map((p) => summaryHtml(p.id, p.rows[1], c, shown === p.id))].join("");
  const href = pickerHref(i.appPrefix, tier === "free" ? "free" : shown === "pass" ? "pass" : period);

  return (
    `<div class="pp pp--site" data-pp data-period="${period}" data-tier="${tier}" data-cta="${esc(c.cta)}" data-cta-free="${esc(c.ctaFree)}">` +
    `<fieldset class="pp-seg"><legend class="sr">${esc(c.period)}</legend>${seg}</fieldset>` +
    `<div class="pp-grid">` +
    `<div class="pp-rows">${rows}</div>` +
    `<div class="pp-sum" role="group" aria-labelledby="pp-sum-h">` +
    `<h3 class="pp-sum-h" id="pp-sum-h">${esc(c.summary)}</h3>` +
    `<div aria-live="polite">${sums}</div>` +
    `<label class="pp-accept"><input type="checkbox" id="pp-accept" required><span class="pp-box" aria-hidden="true">${CHECK}</span><span>${accept}</span></label>` +
    `<a class="btn btn-p pp-cta" href="${esc(href)}" aria-disabled="true" aria-describedby="pp-hint" data-pp-cta><span>${esc(tier === "free" ? c.ctaFree : c.cta)}</span><svg class="i arr" aria-hidden="true"><use href="#i-arrow"/></svg></a>` +
    `<p class="pp-hint" id="pp-hint">${esc(c.acceptFirst)}</p>` +
    `</div></div></div>`
  );
}

/** Swaps the month/year toggle and the plan cards of the /pro v3 markup for the picker (the terms line and the table stay). */
export function withPlanPicker(html: string, picker: string): string {
  const start = html.indexOf('<div style="text-align:center"><div class="seg"');
  const end = html.indexOf('<p class="terms">', start);
  if (start < 0 || end < 0) return html;
  return `${html.slice(0, start)}${picker}\n  ${html.slice(end)}`;
}

/** The /pro hero's animated grainy gradient (CSS in pricing.css): one decorative layer, first child of the hero. */
export const HERO_GRAIN = '<div class="pp-grain" aria-hidden="true"><i class="pp-grain-a"></i><i class="pp-grain-b"></i></div>';

export function withHeroGrain(html: string): string {
  return html.includes("pp-grain") ? html : html.replace('<section class="hero">', `<section class="hero pp-hero">${HERO_GRAIN}`);
}
