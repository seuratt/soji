import type { AppLocale } from "./copy";

/**
 * Sign-in pages v2 (APP-534). Only the words the v2 forms add; titles, labels and server errors stay in copy-auth.ts
 * (shared with v1 and the e-mails). No upsell on these pages: the register intro says what the account is for, not
 * what Pro costs.
 */
const copy = {
  en: {
    summaryOne: "Check this before continuing:",
    summaryMany: "Check these {n} things before continuing:",
    required: "Fill in this field.",
    nameShort: "Write at least 2 characters.",
    termsNeeded: "Accept the terms to create the account.",
    show: "Show password",
    hide: "Hide password",
    registerIntro: "Your remote job search in one place: jobs, applications, CVs and what you earn.",
    or: "or",
    sending: "Sending…",
    verifyOkTitle: "E-mail confirmed",
    verifyBadTitle: "Link not valid",
    help: "Trouble signing in?",
    paused: "New sign-ups are paused for now. If you already have an account, sign in.",
    resetInvalidTitle: "This link no longer works",
    newLink: "Ask for a new link",
    verifyDocTitle: "Confirm e-mail",
  },
  pt: {
    summaryOne: "Verifica isto antes de continuar:",
    summaryMany: "Verifica estas {n} coisas antes de continuar:",
    required: "Preenche este campo.",
    nameShort: "Escreve pelo menos 2 caracteres.",
    termsNeeded: "Aceita os termos para criar a conta.",
    show: "Mostrar password",
    hide: "Esconder password",
    registerIntro: "A tua procura de trabalho remoto num só sítio: vagas, candidaturas, CVs e o que ganhas.",
    or: "ou",
    sending: "A enviar…",
    verifyOkTitle: "E-mail confirmado",
    verifyBadTitle: "Link sem validade",
    help: "Problemas a entrar?",
    paused: "As novas adesões estão suspensas por agora. Se já tens conta, entra.",
    resetInvalidTitle: "Este link já não funciona",
    newLink: "Pedir novo link",
    verifyDocTitle: "Confirmar e-mail",
  },
  es: {
    summaryOne: "Revisa esto antes de continuar:",
    summaryMany: "Revisa estas {n} cosas antes de continuar:",
    required: "Rellena este campo.",
    nameShort: "Escribe al menos 2 caracteres.",
    termsNeeded: "Acepta los términos para crear la cuenta.",
    show: "Mostrar contraseña",
    hide: "Ocultar contraseña",
    registerIntro: "Tu búsqueda de trabajo remoto en un solo lugar: ofertas, candidaturas, CVs y lo que ganas.",
    or: "o",
    sending: "Enviando…",
    verifyOkTitle: "Correo confirmado",
    verifyBadTitle: "Enlace no válido",
    help: "¿Problemas para entrar?",
    paused: "Las nuevas altas están suspendidas por ahora. Si ya tienes cuenta, entra.",
    resetInvalidTitle: "Este enlace ya no funciona",
    newLink: "Pedir un enlace nuevo",
    verifyDocTitle: "Confirmar correo",
  },
} satisfies Record<AppLocale, Record<string, string>>;

export type AuthV2Copy = (typeof copy)["en"];
export const AUTH_V2_COPY: Record<AppLocale, AuthV2Copy> = copy;
