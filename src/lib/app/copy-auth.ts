import { AUTH_COPY } from "@/lib/academy/copy-auth";
import type { AppLocale } from "./copy";

/**
 * Sign-in copy for the SOJI App (APP-030). Error messages are shared with the Academy (same account, same rules);
 * only titles, the e-mails and the "unavailable" text are the app's own.
 */
const base = {
  en: {
    login: { title: "Sign in to SOJI", intro: "Your remote job search in one place: jobs that fit you, your applications and your CVs.", submit: "Sign in", forgot: "Forgot your password?", none: "No account yet?", signup: "Create one", resetDone: "Password changed. Sign in with the new one.", confirmed: "Your email is confirmed. Sign in with your password to continue." },
    register: { title: "Create your SOJI account", intro: "Free: check your CV and work out the right rate. SOJI Pro · Up to 10 jobs a week, depending on the matching opportunities available. 7 days free, no card.", name: "Your name", email: "E-mail", password: "Password", passwordHint: "At least 10 characters.", terms: "I accept the terms and the privacy policy.", legal: "Read the terms and privacy", submit: "Create account", have: "Already have an account?", login: "Sign in" },
    forgot: { title: "Reset your password", intro: "Enter your e-mail. If an account exists, we send a link that works for one hour.", submit: "Send the link", back: "Back to sign in" },
    reset: { title: "Choose a new password", password: "New password", submit: "Save password", invalid: "This link has expired or was already used. Ask for a new one." },
    verify: { ok: "Your e-mail is confirmed.", invalid: "This link has expired or was already used.", go: "Open SOJI" },
    unavailable: "SOJI Pro is not open yet.",
    mail: {
      verifySubject: "Confirm your e-mail for SOJI",
      verifyHeading: "Confirm your e-mail",
      verifyBody: "Hi {name},\n\nConfirm your e-mail to finish creating your SOJI account. The link works for 24 hours.\n\nIf you did not create this account, ignore this message.",
      verifyButton: "Confirm e-mail",
      resetSubject: "Reset your SOJI password",
      resetHeading: "Choose a new password",
      resetBody: "Hi {name},\n\nUse the button below to choose a new password. It works for one hour and only once.\n\nIf you did not ask for this, ignore this message; your password stays the same.",
      resetButton: "Choose a new password",
    },
  },
  pt: {
    login: { title: "Entrar na SOJI", intro: "A tua procura de trabalho remoto num só sítio: vagas que servem ao teu perfil, candidaturas e CVs.", submit: "Entrar", forgot: "Esqueceste a password?", none: "Ainda não tens conta?", signup: "Cria uma", resetDone: "Password alterada. Entra com a nova.", confirmed: "O teu email está confirmado. Entra com a tua password para continuares." },
    register: { title: "Cria a tua conta SOJI", intro: "Grátis: verificar o teu CV e calcular a tarifa certa. SOJI Pro · Até 10 vagas por semana, conforme as oportunidades compatíveis disponíveis. 7 dias grátis, sem cartão.", name: "O teu nome", email: "E-mail", password: "Password", passwordHint: "Pelo menos 10 caracteres.", terms: "Aceito os termos e a política de privacidade.", legal: "Ler os termos e a privacidade", submit: "Criar conta", have: "Já tens conta?", login: "Entrar" },
    forgot: { title: "Repor a password", intro: "Indica o teu e-mail. Se existir uma conta, enviamos um link válido durante uma hora.", submit: "Enviar o link", back: "Voltar a entrar" },
    reset: { title: "Escolhe uma nova password", password: "Nova password", submit: "Guardar password", invalid: "Este link expirou ou já foi usado. Pede um novo." },
    verify: { ok: "O teu e-mail está confirmado.", invalid: "Este link expirou ou já foi usado.", go: "Abrir a SOJI" },
    unavailable: "O SOJI Pro ainda não está aberto.",
    mail: {
      verifySubject: "Confirma o teu e-mail na SOJI",
      verifyHeading: "Confirma o teu e-mail",
      verifyBody: "Olá {name},\n\nConfirma o teu e-mail para terminares a criação da conta SOJI. O link vale 24 horas.\n\nSe não criaste esta conta, ignora esta mensagem.",
      verifyButton: "Confirmar e-mail",
      resetSubject: "Repor a tua password SOJI",
      resetHeading: "Escolhe uma nova password",
      resetBody: "Olá {name},\n\nUsa o botão abaixo para escolher uma nova password. O link vale uma hora e só pode ser usado uma vez.\n\nSe não pediste isto, ignora esta mensagem; a tua password mantém-se.",
      resetButton: "Escolher nova password",
    },
  },
  es: {
    login: { title: "Entrar en SOJI", intro: "Tu búsqueda de trabajo remoto en un solo lugar: ofertas que encajan contigo, candidaturas y CVs.", submit: "Entrar", forgot: "¿Olvidaste la contraseña?", none: "¿Aún no tienes cuenta?", signup: "Crea una", resetDone: "Contraseña cambiada. Entra con la nueva.", confirmed: "Tu email está confirmado. Entra con tu contraseña para continuar." },
    register: { title: "Crea tu cuenta SOJI", intro: "Gratis: revisar tu CV y calcular la tarifa adecuada. SOJI Pro · Hasta 10 ofertas semanales, según las oportunidades compatibles disponibles. 7 días gratis, sin tarjeta.", name: "Tu nombre", email: "Correo", password: "Contraseña", passwordHint: "Al menos 10 caracteres.", terms: "Acepto los términos y la política de privacidad.", legal: "Leer los términos y la privacidad", submit: "Crear cuenta", have: "¿Ya tienes cuenta?", login: "Entrar" },
    forgot: { title: "Restablecer la contraseña", intro: "Escribe tu correo. Si existe una cuenta, enviamos un enlace válido durante una hora.", submit: "Enviar el enlace", back: "Volver a entrar" },
    reset: { title: "Elige una nueva contraseña", password: "Nueva contraseña", submit: "Guardar contraseña", invalid: "Este enlace caducó o ya se usó. Pide uno nuevo." },
    verify: { ok: "Tu correo está confirmado.", invalid: "Este enlace caducó o ya se usó.", go: "Abrir SOJI" },
    unavailable: "SOJI Pro aún no está abierto.",
    mail: {
      verifySubject: "Confirma tu correo en SOJI",
      verifyHeading: "Confirma tu correo",
      verifyBody: "Hola {name},\n\nConfirma tu correo para terminar de crear tu cuenta SOJI. El enlace vale 24 horas.\n\nSi no creaste esta cuenta, ignora este mensaje.",
      verifyButton: "Confirmar correo",
      resetSubject: "Restablece tu contraseña de SOJI",
      resetHeading: "Elige una nueva contraseña",
      resetBody: "Hola {name},\n\nUsa el botón de abajo para elegir una nueva contraseña. Vale una hora y solo una vez.\n\nSi no lo pediste, ignora este mensaje; tu contraseña no cambia.",
      resetButton: "Elegir nueva contraseña",
    },
  },
};

export type AppAuthCopy = (typeof base)["en"] & { errors: Record<string, string> };

export const APP_AUTH_COPY: Record<AppLocale, AppAuthCopy> = {
  en: { ...base.en, errors: { ...AUTH_COPY.en.errors, unavailable: base.en.unavailable, pilot_intake_paused: "New sign-ups are paused. You can sign in with an existing account." } },
  pt: { ...base.pt, errors: { ...AUTH_COPY.pt.errors, unavailable: base.pt.unavailable, pilot_intake_paused: "As novas adesões estão suspensas. Podes entrar com uma conta existente." } },
  es: { ...base.es, errors: { ...AUTH_COPY.es.errors, unavailable: base.es.unavailable, pilot_intake_paused: "Las nuevas altas están suspendidas. Puedes entrar con una cuenta existente." } },
};
