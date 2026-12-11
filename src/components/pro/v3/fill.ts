import type { ProV3Copy, ProV3Payload } from "./types";

/**
 * Server side of the /pro v3 page: fills the static markup (template.html) with the page language's copy and the real
 * figures, so the HTML a crawler or a no-JS visitor gets already has every heading, text, price and working link. The
 * browser script (runtime.ts) then builds the interactive parts on top of the same markup.
 * The copy is our own JSON (it may hold <br> on purpose); data values (role titles, numbers) are escaped.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function regionName(code: string, intl: string): string {
  try {
    return new Intl.DisplayNames([intl, "en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** {c} country name, {cc} code, {day} monthly per-day price, {month} yearly per-month price, {date} snapshot date. */
export function textVars(s: string, P: ProV3Payload): string {
  return s
    .replace(/\{c\}/g, regionName(P.origin, P.intl))
    .replace(/\{cc\}/g, P.origin)
    .replace(/\{day\}/g, P.price.monthDay)
    .replace(/\{month\}/g, P.price.yearMonth)
    .replace(/\{date\}/g, P.updated)
    .replace(/\{about\}/g, `${P.sitePrefix}/about`)
    .replace(/\{jobs\}/g, `${P.sitePrefix}/jobs`)
    .replace(/\{method\}/g, `${P.sitePrefix}/pro/how-matching-works`);
}

/** Link targets of `data-link` (same rules as runtime.ts `links()`). */
export function linkHref(key: string, P: ProV3Payload): string {
  if (key.startsWith("reg:")) return `${P.appPrefix}/register?src=${key.slice(4)}`;
  const map: Record<string, string> = {
    home: P.sitePrefix || "/",
    jobs: `${P.sitePrefix}/jobs`,
    login: `${P.appPrefix}/login`,
    finance: `${P.appPrefix}/finance`,
    about: `${P.sitePrefix}/about`,
  };
  return map[key] ?? "#";
}

export type ProofCell = { n: number; key: "pr.new" | "pr.co" | "pr.pt"; plus?: boolean };

export function fillTemplate(html: string, P: ProV3Payload, proof: ProofCell[]): string {
  const copy = P.copy as unknown as Record<string, unknown>;
  const fmt = (n: number) => new Intl.NumberFormat(P.intl, { useGrouping: true }).format(n);
  let out = html
    .replace("{{proof}}", proof.map((c) => `<div><b class="num" data-count="${c.n}"${c.plus ? ' data-suffix="+"' : ""}>${fmt(c.n)}${c.plus ? "+" : ""}</b><p data-t="${c.key}"></p></div>`).join(""))
    .replace(/\{\{priceMonth\}\}/g, esc(P.price.month));
  // Empty elements with data-t get their text (elements with children are left to the script).
  out = out.replace(/(<([a-z0-9]+)\b[^>]*?\bdata-t="([^"]+)"[^>]*>)(<\/\2>)/g, (m, open: string, _tag: string, key: string, close: string) => {
    const v = copy[key];
    return typeof v === "string" ? open + textVars(v, P) + close : m;
  });
  // Lists the script rebuilds anyway, rendered here too so the text is in the HTML (FAQ, plans, comparison table).
  const ic = (n: string) => `<svg class="i"><use href="#i-${n}"/></svg>`;
  const li = (xs: string[]) => xs.map((x) => `<li>${ic("check")}<span>${x}</span></li>`).join("");
  const c = P.copy;
  out = out
    .replace('<div id="faq"></div>', `<div id="faq">${c.fq.map(([q, a]) => `<details><summary>${textVars(q, P)}${ic("plus")}</summary><p>${textVars(a, P)}</p></details>`).join("")}</div>`)
    .replace('<ul id="freeL"></ul>', `<ul id="freeL">${li(c["pc.fl"])}</ul>`)
    .replace('<ul id="proL"></ul>', `<ul id="proL">${li(c["pc.pl"])}</ul>`)
    .replace('<table class="ctab" id="ctab"></table>', `<table class="ctab" id="ctab"><tr>${c["pc.ch"].map((h) => `<th>${h}</th>`).join("")}</tr>${c["pc.crows"].map((r) => `<tr><td>${r[0]}</td>${[r[1], r[2]].map((v) => `<td>${v === "✓" ? ic("check") : v === "—" ? '<span class="dash">—</span>' : v}</td>`).join("")}</tr>`).join("")}</table>`);
  out = out.replace(/\bdata-t-aria="([^"]+)"/g, (m, key: string) => {
    const v = copy[key];
    return typeof v === "string" ? `${m} aria-label="${esc(textVars(v, P))}"` : m;
  });
  out = out.replace(/href="#"(\s+(?:[a-z-]+="[^"]*"\s+)*?)data-link="([^"]+)"/g, (_m, mid: string, key: string) => `href="${esc(linkHref(key, P))}"${mid}data-link="${key}"`);
  return out;
}

export type { ProV3Copy };
