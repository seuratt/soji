/**
 * Shared "Apple" e-mail layout (newsletter carta-01 v3, Pedro 2026-12-08: use this design in every e-mail).
 * Table-based, inline styles only, light scheme only, max width 640 px. Every text passed in must already be HTML-escaped
 * (use `esc`), except where a parameter says it takes HTML.
 */

export const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Display','SF Pro Text','Helvetica Neue',Helvetica,Arial,sans-serif";
export const INK = "#1d1d1f";
export const GREY = "#6e6e73";
export const SOFT = "#f5f5f7";
export const LINK = "#0066cc";
export const FINE = "#86868b";
export const ACCENT = "#bf4800";
/** The SOJI mark (3D mascot) for e-mails. */
export const MARK_URL = "https://hiring.sojistudio.com/app/brand/mark-128.png";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A paragraph. `html` is inserted as is. */
export function p(html: string, o: { size?: number; color?: string; align?: "left" | "center"; mb?: number; weight?: number } = {}) {
  const { size = 17, color = INK, align = "left", mb = 18, weight = 400 } = o;
  return `<p style="margin:0 0 ${mb}px;font-family:${FONT};font-size:${size}px;line-height:1.5;color:${color};text-align:${align};font-weight:${weight}">${html}</p>`;
}

/** Rounded pill button. `label` is HTML. */
export function pill(href: string, label: string, o: { dark?: boolean; big?: boolean } = {}) {
  const [bg, fg] = o.dark === false ? ["#ffffff", INK] : [INK, "#ffffff"];
  const pad = o.big ? "16px 34px" : "12px 26px";
  const fs = o.big ? "17px" : "15px";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="${bg}" style="border-radius:980px">`
    + `<a href="${esc(href)}" style="display:inline-block;padding:${pad};font-family:${FONT};font-size:${fs};font-weight:600;color:${fg};text-decoration:none;border-radius:980px">${label}</a></td></tr></table>`;
}

/** Centered hero: small coloured kicker, big title (HTML, may hold <br>), grey lead. */
export function hero(kicker: string, titleHtml: string, lead?: string) {
  return `<tr><td align="center" style="padding:36px 32px 8px">`
    + p(kicker, { size: 15, color: ACCENT, align: "center", mb: 10, weight: 600 })
    + `<h1 style="margin:0 0 16px;font-family:${FONT};font-size:40px;line-height:1.1;font-weight:700;letter-spacing:-0.8px;color:${INK};text-align:center">${titleHtml}</h1>`
    + (lead ? p(lead, { size: 19, color: GREY, align: "center", mb: 0 }) : "")
    + `</td></tr>`;
}

/** Body text block with the letter's side padding. `html` is a list of ready paragraphs. */
export function body(html: string, pad = "28px 40px 8px") {
  return `<tr><td style="padding:${pad}">${html}</td></tr>`;
}

/** Black rounded card (the promo block of the newsletter). */
export function darkCard(o: {
  tag?: string; titleHtml: string; sub?: string; price?: string; per?: string; priceNote?: string;
  boxHtml?: string; feats?: string[]; cta?: { href: string; label: string }; fineHtml?: string;
}) {
  const feats = (o.feats ?? []).map((f) => `<tr><td valign="top" style="padding:0 10px 10px 0;font-family:${FONT};font-size:16px;color:#2997ff">&#10003;</td><td style="padding:0 0 10px;font-family:${FONT};font-size:15px;line-height:1.45;color:#e8e8ed">${f}</td></tr>`).join("");
  return `<tr><td style="padding:8px 16px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="border-radius:24px"><tr><td align="center" style="padding:44px 28px 36px">`
    + (o.tag ? `<div style="display:inline-block;margin:0 0 18px;padding:6px 14px;border:1px solid #ff9f0a;border-radius:980px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:2px;color:#ff9f0a">${o.tag}</div>` : "")
    + `<h2 style="margin:0 0 10px;font-family:${FONT};font-size:34px;line-height:1.12;font-weight:700;letter-spacing:-0.6px;color:#ffffff;text-align:center">${o.titleHtml}</h2>`
    + (o.sub ? p(o.sub, { size: 17, color: "#a1a1a6", align: "center", mb: 26 }) : "")
    + (o.price ? `<div style="font-family:${FONT};color:#ffffff;text-align:center"><span style="font-size:60px;font-weight:700;letter-spacing:-2px">${o.price}</span><span style="font-size:20px;font-weight:600;color:#a1a1a6">${o.per ?? ""}</span></div>` : "")
    + (o.priceNote ? p(o.priceNote, { size: 14, color: "#a1a1a6", align: "center", mb: 22 }) : "")
    + (o.boxHtml ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-radius:14px" bgcolor="${INK}"><tr><td style="padding:16px 18px;font-family:${FONT};font-size:15px;line-height:1.45;color:#ffffff;text-align:center">${o.boxHtml}</td></tr></table>` : "")
    + (feats ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 26px;text-align:left">${feats}</table>` : `<div style="height:24px"></div>`)
    + (o.cta ? pill(o.cta.href, `${o.cta.label} &rsaquo;`, { dark: false, big: true }) : "")
    + (o.fineHtml ? `<p style="margin:20px 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${FINE};text-align:center">${o.fineHtml}</p>` : "")
    + `</td></tr></table></td></tr>`;
}

/** Small grey centred footer lines (HTML). */
export function footer(lines: string[]) {
  return `<tr><td style="padding:24px 40px 32px">${lines.map((l, i) => p(l, { size: 12, color: FINE, align: "center", mb: i === lines.length - 1 ? 0 : 10 })).join("")}</td></tr>`;
}

/** Whole document: "SOJI" wordmark, hidden preheader, then the given rows. */
export function appleShell(o: { lang: string; preheader: string; rows: string[] }) {
  const pre = `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#ffffff">${esc(o.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>`;
  return `<!doctype html><html lang="${esc(o.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>`
    + `<body style="margin:0;padding:0;background:#ffffff">${pre}`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff"><tr><td align="center">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px">`
    // Pedro 2026-12-14: the 3D mascot above the wordmark (absolute URL: mail clients load nothing relative).
    + `<tr><td align="center" style="padding:28px 24px 0"><img src="${MARK_URL}" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;border-radius:11px"></td></tr>`
    + `<tr><td align="center" style="padding:8px 24px 8px;font-family:${FONT};font-size:20px;font-weight:700;letter-spacing:-0.3px;color:${INK}">SOJI</td></tr>`
    + o.rows.join("")
    + `</table></td></tr></table></body></html>`;
}
