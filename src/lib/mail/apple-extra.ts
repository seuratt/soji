/**
 * Extra pieces for the "Apple" e-mail design (see apple-layout.ts), used by the site e-mails (digest, lifecycle, saved roles,
 * lead magnet, CV Review, application follow-ups). Same rules: tables, inline styles, light scheme only. Text passed in must
 * already be escaped unless a parameter says otherwise; every href is escaped here.
 */
import { ACCENT, FINE, FONT, GREY, INK, LINK, SOFT, appleShell, esc, p } from "./apple-layout";

/** The empty preheader appleShell writes when there is none: removed so mails without a preheader keep having none. */
const EMPTY_PRE = `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#ffffff">&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>`;

/** appleShell with an optional preheader and an optional <title>. */
export function appleDoc(o: { lang: string; preheader?: string; title?: string; rows: string[] }) {
  let html = appleShell({ lang: o.lang, preheader: o.preheader ?? "", rows: o.rows });
  if (!o.preheader) html = html.replace(EMPTY_PRE, "");
  if (o.title) html = html.replace("</head>", `<title>${esc(o.title)}</title></head>`);
  return html;
}

/** Inline text link in the blue of the design. `label` is HTML. */
export const link = (href: string, label: string, o: { color?: string; weight?: number; underline?: boolean } = {}) =>
  `<a href="${esc(href)}" style="color:${o.color ?? LINK};font-weight:${o.weight ?? 400};text-decoration:${o.underline ? "underline" : "none"}">${label}</a>`;

/** Small coloured label above a block (like the hero kicker). `html` is inserted as is. */
export const kicker = (html: string, o: { color?: string; align?: "left" | "center"; mb?: number } = {}) =>
  p(html, { size: 13, color: o.color ?? GREY, align: o.align ?? "left", mb: o.mb ?? 6, weight: 600 });

/** Heading inside a block. `html` is inserted as is. */
export const heading = (html: string, o: { size?: number; align?: "left" | "center"; mb?: number; color?: string } = {}) =>
  `<h2 style="margin:0 0 ${o.mb ?? 10}px;font-family:${FONT};font-size:${o.size ?? 22}px;line-height:1.2;font-weight:700;letter-spacing:-0.3px;color:${o.color ?? INK};text-align:${o.align ?? "left"}">${html}</h2>`;

/** Grey rounded card (#f5f5f7) as its own row. `html` is the content. */
export const softCard = (html: string, o: { pad?: string; inner?: string; align?: "left" | "center" } = {}) =>
  `<tr><td style="padding:${o.pad ?? "8px 24px"}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${SOFT}" style="border-radius:18px"><tr><td${o.align === "center" ? ' align="center"' : ""} style="padding:${o.inner ?? "22px 26px"}">${html}</td></tr></table></td></tr>`;

/** Grey rounded card inside a text block (not a row of its own). `html` is the content. */
export const innerCard = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${SOFT}" style="border-radius:14px;margin:0 0 12px"><tr><td style="padding:16px 18px">${html}</td></tr></table>`;

/** Black rounded card with a kicker, a short lead and a white pill (smaller than apple-layout's darkCard). HTML in, href escaped. */
export function darkPromo(o: { kicker: string; leadHtml: string; href: string; ctaHtml: string }) {
  return `<tr><td style="padding:8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="border-radius:24px"><tr><td align="center" style="padding:34px 28px 32px">`
    + p(o.kicker, { size: 13, color: "#ff9f0a", align: "center", mb: 10, weight: 700 })
    + heading(o.leadHtml, { size: 24, align: "center", mb: 22, color: "#ffffff" })
    + pillLight(o.href, o.ctaHtml)
    + `</td></tr></table></td></tr>`;
}

/** White pill for dark backgrounds. */
const pillLight = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="#ffffff" style="border-radius:980px">`
  + `<a href="${esc(href)}" style="display:inline-block;padding:12px 26px;font-family:${FONT};font-size:15px;font-weight:600;color:${INK};text-decoration:none;border-radius:980px">${label}</a></td></tr></table>`;

/** A job as a grey card: meta line, linked title, pay and a "view" link on the right. All texts already escaped. */
export function jobCard(o: { href: string; titleHtml: string; metaHtml?: string; payHtml?: string; viewHtml?: string }) {
  const bottom = o.payHtml || o.viewHtml
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px"><tr>`
      + `<td style="font-family:${FONT};font-size:17px;font-weight:700;color:${INK}">${o.payHtml ?? ""}</td>`
      + (o.viewHtml ? `<td align="right" style="font-family:${FONT};font-size:15px">${link(o.href, o.viewHtml)}</td>` : "")
      + `</tr></table>`
    : "";
  return softCard(
    (o.metaHtml ? kicker(o.metaHtml) : "")
      + `<a href="${esc(o.href)}" style="font-family:${FONT};font-size:19px;line-height:1.3;font-weight:700;letter-spacing:-0.2px;color:${INK};text-decoration:none">${o.titleHtml}</a>`
      + bottom,
    { pad: "6px 24px" },
  );
}

/** Footer link (small, grey, underlined). */
export const footLink = (href: string, label: string) => `<a href="${esc(href)}" style="color:${GREY};text-decoration:underline">${label}</a>`;

/** Vertical space as a row. */
export const spacer = (px: number) => `<tr><td style="height:${px}px;line-height:${px}px;font-size:0">&nbsp;</td></tr>`;

export { ACCENT, FINE, GREY, INK, LINK, SOFT };
