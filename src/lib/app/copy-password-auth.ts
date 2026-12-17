import type { AppLocale } from "@/lib/app/copy";

/** Password sign-up and login (Pedro 17/12): the lines added around the password forms. */
export const PASSWORD_AUTH_COPY: Record<AppLocale, { noPassword: string; createLink: string; createTitle: string; createIntro: string }> = {
  en: {
    noPassword: "Did you create your account with an e-mail code?",
    createLink: "Create your password",
    createTitle: "Create your password",
    createIntro: "Your account was made with an e-mail code. Enter your e-mail and we'll send one link to set a password. After that you log in with e-mail and password.",
  },
  pt: {
    noPassword: "Criaste a conta com um código por e-mail?",
    createLink: "Cria a tua password",
    createTitle: "Cria a tua password",
    createIntro: "A tua conta foi criada com um código por e-mail. Escreve o teu e-mail e enviamos um link para definires uma password. Depois entras com e-mail e password.",
  },
  es: {
    noPassword: "¿Creaste tu cuenta con un código por correo?",
    createLink: "Crea tu contraseña",
    createTitle: "Crea tu contraseña",
    createIntro: "Tu cuenta se creó con un código por correo. Escribe tu correo y te enviamos un enlace para elegir una contraseña. Después entras con correo y contraseña.",
  },
};
