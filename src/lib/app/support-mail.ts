import { appPath, type AppLocale } from "@/lib/app/copy";
import { absoluteUrl } from "@/lib/site";
import { renderAppEmail } from "@/lib/mail/layout";
import { sendTransactional } from "@/lib/mail/transactional";

const MAIL = {
  pt: {
    reply: "Nova resposta da equipa SOJI",
    replyBody: "A equipa SOJI respondeu ao pedido",
    open: "Abrir pedido",
    confirm: "Confirma o teu pedido à SOJI",
    confirmBody: "Abre a ligação e confirma o envio do teu pedido. A ligação é válida por 30 minutos.",
    access: "Aceder ao teu pedido à SOJI",
    accessBody: "Usa a ligação abaixo para aceder ao teu pedido. A ligação é válida por 30 minutos.",
    confirmButton: "Abrir confirmação",
  },
  en: {
    reply: "New reply from the SOJI team",
    replyBody: "The SOJI team replied to request",
    open: "Open request",
    confirm: "Confirm your request to SOJI",
    confirmBody: "Open the link and confirm that you want to send your request. This link is valid for 30 minutes.",
    access: "Access your SOJI request",
    accessBody: "Use the link below to access your request. This link is valid for 30 minutes.",
    confirmButton: "Open confirmation",
  },
  es: {
    reply: "Nueva respuesta del equipo SOJI",
    replyBody: "El equipo SOJI respondió a la solicitud",
    open: "Abrir solicitud",
    confirm: "Confirma tu solicitud a SOJI",
    confirmBody: "Abre el enlace y confirma el envío de tu solicitud. El enlace es válido durante 30 minutos.",
    access: "Accede a tu solicitud a SOJI",
    accessBody: "Usa el enlace para acceder a tu solicitud. El enlace es válido durante 30 minutos.",
    confirmButton: "Abrir confirmación",
  },
};

export const supportReference = (ticketId: string) => `SA-${ticketId.slice(-8)}`;
export const supportReplyTitle = (locale: AppLocale) => MAIL[locale].reply;
export const accountSupportPath = (locale: AppLocale, ticketId: string) => appPath(locale, `/help/${encodeURIComponent(ticketId)}`);
export const externalSupportPath = (locale: AppLocale) => `${locale === "en" ? "" : `/${locale}`}/ajuda-soji-app`;
export const externalConfirmationPath = (locale: AppLocale, token: string) => `${externalSupportPath(locale)}/confirmar/${encodeURIComponent(token)}`;

/** All support mail is fixed template copy and an application-owned destination. */
export function sendSupportMail(
  to: string,
  locale: AppLocale,
  notice: { kind: "reply"; ticketId: string; token?: string } | { kind: "confirm" | "access"; token: string },
) {
  const c = MAIL[locale];
  const reply = notice.kind === "reply";
  const subject = reply ? c.reply : c[notice.kind];
  const body = reply ? `${c.replyBody} ${supportReference(notice.ticketId)}.` : notice.kind === "confirm" ? c.confirmBody : c.accessBody;
  const href = notice.token ? externalConfirmationPath(locale, notice.token) : notice.kind === "reply" ? accountSupportPath(locale, notice.ticketId) : externalSupportPath(locale);
  const button = { label: notice.kind === "confirm" ? c.confirmButton : c.open, href: absoluteUrl(href) };
  return sendTransactional({
    to, locale, subject, tag: `support_${notice.kind}`, metadataOnly: true,
    ...renderAppEmail({ locale, heading: subject, body, button, externalSupport: !!notice.token }),
  });
}
