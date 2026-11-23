import { SITE_URL } from "@/lib/site";
import { appLocale, appPath } from "@/lib/app/copy";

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

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function renderAppEmail(opts: { locale: string; heading: string; body: string; button?: { label: string; href: string }; externalSupport?: boolean; invitation?: boolean }) {
  const l = appLocale(opts.locale);
  const f = FOOTER[l];
  const prefs = `${SITE_URL}${appPath(l, "/settings")}`;
  const plainFooter = opts.invitation ? INVITE_FOOTER[l] : opts.externalSupport ? EXTERNAL_FOOTER[l] : null;
  const footer = plainFooter ? esc(plainFooter) : `${esc(f.why)} <a href="${esc(prefs)}" style="color:#6b6b6b">${esc(f.prefs)}</a>`;
  const paras = opts.body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const btn = opts.button
    ? `<p style="margin:24px 0"><a href="${esc(opts.button.href)}" style="display:inline-block;background:#2f5fe0;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${esc(opts.button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="${l}"><body style="margin:0;background:#f5f5f5;padding:24px 12px">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;padding:28px;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.6;color:#0a0a0a">
<p style="margin:0 0 20px"><span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:#2f5fe0;color:#fff;font-weight:700">S</span> <b style="vertical-align:middle">SOJI</b></p>
<h1 style="font-size:20px;line-height:1.3;margin:0 0 12px">${esc(opts.heading)}</h1>
${paras.map((p) => `<p style="margin:0 0 12px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("\n")}
${btn}
<p style="margin:28px 0 0;font-size:12px;color:#6b6b6b">${footer}</p>
</div></body></html>`;
  const text = [opts.heading, ...paras, opts.button ? `${opts.button.label}: ${opts.button.href}` : "", plainFooter ?? `${f.prefs}: ${prefs}`].filter(Boolean).join("\n\n");
  return { html, text };
}
