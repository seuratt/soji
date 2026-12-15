import { SITE_URL } from "@/lib/site";
import { appLocale, appPath } from "@/lib/app/copy";
import { FINE, FONT, INK, appleShell, body, esc, footer, p, pill } from "./apple-layout";

/**
 * Shared e-mail layout for the SOJI App (APP-050): SOJI header, body paragraphs, optional button, footer with the preferences link.
 * Input is plain text (paragraphs split by a blank line); everything is escaped here, so callers never build HTML.
 */
const FOOTER = {
  en: { prefs: "E-mail preferences", why: "You get this because you have a SOJI account." },
  pt: { prefs: "Preferências de e-mail", why: "Recebes isto porque tens uma conta SOJI." },
  es: { prefs: "Preferencias de correo", why: "Recibes esto porque tienes una cuenta SOJI." },
} as const;

const EXTERNAL_FOOTER = {
  en: "You received this because a support request was made using this address.",
  pt: "Recebeste esta mensagem porque foi feito um pedido de suporte com este endereço.",
  es: "Has recibido este mensaje porque se ha hecho una solicitud de soporte con esta dirección.",
};

const INVITE_FOOTER = {
  en: "You received this because SOJI sent an invitation to this address.",
  pt: "Recebeste esta mensagem porque a SOJI enviou um convite para este endereço.",
  es: "Has recibido este mensaje porque SOJI envió una invitación a esta dirección.",
};

/**
 * `avi` (Avi fase 5, switch avi_voice): one line in Avi's voice with the mascot, above the heading. The e-mail stays signed
 * as before; Avi only opens it. The picture is decorative (alt says who it is); the line is in the text version too.
 */
export function renderAppEmail(opts: { locale: string; heading: string; body: string; button?: { label: string; href: string }; externalSupport?: boolean; invitation?: boolean; avi?: { line: string; alt: string } }) {
  const l = appLocale(opts.locale);
  const f = FOOTER[l];
  const prefs = `${SITE_URL}${appPath(l, "/settings")}`;
  const plainFooter = opts.invitation ? INVITE_FOOTER[l] : opts.externalSupport ? EXTERNAL_FOOTER[l] : null;
  const footerHtml = plainFooter ? esc(plainFooter) : `${esc(f.why)} <a href="${esc(prefs)}" style="color:${FINE}">${esc(f.prefs)}</a>`;
  const paras = opts.body.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  // Apple layout (Pedro 2026-12-08): same look as the newsletter carta-01 v3.
  const heading = `<tr><td style="padding:32px 40px 4px"><h1 style="margin:0 0 18px;font-family:${FONT};font-size:32px;line-height:1.15;font-weight:700;letter-spacing:-0.6px;color:${INK}">${esc(opts.heading)}</h1></td></tr>`;
  const text_ = paras.map((x, i) => p(esc(x).replace(/\n/g, "<br>"), { mb: i === paras.length - 1 ? 0 : 18 })).join("");
  const btn = opts.button ? `<tr><td style="padding:28px 40px 8px">${pill(opts.button.href, `${esc(opts.button.label)} &rsaquo;`, { big: true })}</td></tr>` : "";
  const avi = opts.avi
    ? `<tr><td style="padding:28px 40px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="vertical-align:middle;padding-right:14px"><img src="${esc(`${SITE_URL}/app/mascot/acenar-160.png`)}" width="56" height="56" alt="${esc(opts.avi.alt)}" style="display:block;border:0"></td><td style="vertical-align:middle;font-family:${FONT};font-size:16px;line-height:1.4;color:${INK}">${esc(opts.avi.line)}</td></tr></table></td></tr>`
    : "";
  const html = appleShell({ lang: l, preheader: (opts.avi?.line ?? paras[0] ?? opts.heading).slice(0, 140), rows: [avi, heading, body(text_, "0 40px 8px"), btn, footer([footerHtml])].filter(Boolean) });
  const text = [opts.avi?.line, opts.heading, ...paras, opts.button ? `${opts.button.label}: ${opts.button.href}` : "", plainFooter ?? `${f.prefs}: ${prefs}`].filter(Boolean).join("\n\n");
  return { html, text };
}
