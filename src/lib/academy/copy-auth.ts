import type { AcademyLocale } from "./locale";

const en = {
  signup: { title: "Create your SOJI Academy account", intro: "Save your progress and unlock the paid modules when you are ready.", name: "Your name", nameHint: "Printed on your certificate if you pass.", email: "E-mail", password: "Password", passwordHint: "At least 10 characters.", newsletter: "Send me the SOJI weekly digest (optional)", terms: "I accept the Academy terms and privacy.", legal: "Read the terms and privacy", submit: "Create account", have: "Already have an account?", login: "Log in" },
  login: { title: "Log in", email: "E-mail", password: "Password", submit: "Log in", forgot: "Forgot your password?", none: "No account yet?", signup: "Create one" },
  forgot: { title: "Reset your password", intro: "Enter your e-mail. If an account exists, we send a link that works for one hour.", submit: "Send the link", sent: "If an account exists for that address, a link is on its way.", back: "Back to log in" },
  reset: { title: "Choose a new password", password: "New password", submit: "Save password", done: "Password changed. Log in with the new one.", invalid: "This link has expired or was already used. Ask for a new one." },
  verify: { confirm: "Confirm my e-mail", ok: "Your e-mail is confirmed. You can now buy the course.", invalid: "This link has expired or was already used.", resend: "Send me a new link", sent: "A new confirmation link is on its way.", pending: "Confirm your e-mail to buy the course." },
  errors: {
    invalid_input: "Please check the fields and try again.",
    invalid_email: "That e-mail does not look right.",
    too_short: "The password needs at least 10 characters.",
    too_long: "The password is too long.",
    too_weak: "Choose a less repetitive password.",
    consent: "You need to accept the terms to create an account.",
    exists: "We could not create the account with those details. Try logging in or resetting the password.",
    bad_login: "E-mail or password is wrong.",
    locked: "Too many attempts. Try again in 15 minutes.",
    rate_limited: "Too many requests. Try again in a few minutes.",
    unavailable: "The Academy is not open yet.",
    generic: "Something went wrong. Try again.",
  },
  mail: {
    verifySubject: "Confirm your e-mail for SOJI Academy",
    verifyBody: "Hi {name},\n\nConfirm your e-mail to finish creating your SOJI Academy account. The link works for 24 hours:\n\n{url}\n\nIf you did not create this account, ignore this message.",
    resetSubject: "Reset your SOJI Academy password",
    resetBody: "Hi {name},\n\nUse this link to choose a new password. It works for one hour and only once:\n\n{url}\n\nIf you did not ask for this, ignore this message; your password stays the same.",
    reminderSubject: "Your SOJI Academy first step takes 10 minutes",
    reminderBody: "Hi {name},\n\nYou created your SOJI Academy account but have not done the first step yet. It takes about 10 minutes and is free:\n\n{url}\n\nThis is the only reminder we send.",
  },
};
export type AuthCopy = typeof en;

const pt: AuthCopy = {
  signup: { title: "Cria a tua conta SOJI Academy", intro: "Guarda o teu progresso e desbloqueia os módulos pagos quando quiseres.", name: "O teu nome", nameHint: "Aparece no certificado se passares.", email: "E-mail", password: "Password", passwordHint: "Pelo menos 10 caracteres.", newsletter: "Quero receber o resumo semanal da SOJI (opcional)", terms: "Aceito os termos e a privacidade da Academy.", legal: "Ler os termos e a privacidade", submit: "Criar conta", have: "Já tens conta?", login: "Entrar" },
  login: { title: "Entrar", email: "E-mail", password: "Password", submit: "Entrar", forgot: "Esqueceste a password?", none: "Ainda não tens conta?", signup: "Cria uma" },
  forgot: { title: "Repor a password", intro: "Indica o teu e-mail. Se existir uma conta, enviamos um link válido durante uma hora.", submit: "Enviar o link", sent: "Se existir uma conta com esse endereço, o link já vai a caminho.", back: "Voltar a entrar" },
  reset: { title: "Escolhe uma nova password", password: "Nova password", submit: "Guardar password", done: "Password alterada. Entra com a nova.", invalid: "Este link expirou ou já foi usado. Pede um novo." },
  verify: { confirm: "Confirmar o meu e-mail", ok: "O teu e-mail está confirmado. Já podes comprar o curso.", invalid: "Este link expirou ou já foi usado.", resend: "Enviar-me um novo link", sent: "Um novo link de confirmação vai a caminho.", pending: "Confirma o teu e-mail para comprar o curso." },
  errors: {
    invalid_input: "Verifica os campos e tenta outra vez.",
    invalid_email: "Esse e-mail não parece correto.",
    too_short: "A password precisa de pelo menos 10 caracteres.",
    too_long: "A password é demasiado longa.",
    too_weak: "Escolhe uma password menos repetitiva.",
    consent: "Tens de aceitar os termos para criar conta.",
    exists: "Não foi possível criar a conta com esses dados. Tenta entrar ou repor a password.",
    bad_login: "E-mail ou password errados.",
    locked: "Demasiadas tentativas. Tenta outra vez dentro de 15 minutos.",
    rate_limited: "Demasiados pedidos. Tenta outra vez dentro de uns minutos.",
    unavailable: "A Academy ainda não está aberta.",
    generic: "Algo correu mal. Tenta outra vez.",
  },
  mail: {
    verifySubject: "Confirma o teu e-mail na SOJI Academy",
    verifyBody: "Olá {name},\n\nConfirma o teu e-mail para terminares a criação da conta na SOJI Academy. O link vale 24 horas:\n\n{url}\n\nSe não criaste esta conta, ignora esta mensagem.",
    resetSubject: "Repor a password da SOJI Academy",
    resetBody: "Olá {name},\n\nUsa este link para escolher uma nova password. Vale uma hora e só pode ser usado uma vez:\n\n{url}\n\nSe não pediste isto, ignora esta mensagem; a tua password mantém-se.",
    reminderSubject: "O primeiro passo da SOJI Academy leva 10 minutos",
    reminderBody: "Olá {name},\n\nCriaste a conta na SOJI Academy mas ainda não fizeste o primeiro passo. Leva cerca de 10 minutos e é grátis:\n\n{url}\n\nEste é o único lembrete que enviamos.",
  },
};

const es: AuthCopy = {
  signup: { title: "Crea tu cuenta de SOJI Academy", intro: "Guarda tu progreso y desbloquea los módulos de pago cuando quieras.", name: "Tu nombre", nameHint: "Aparece en el certificado si apruebas.", email: "Correo electrónico", password: "Contraseña", passwordHint: "Al menos 10 caracteres.", newsletter: "Quiero recibir el resumen semanal de SOJI (opcional)", terms: "Acepto los términos y la privacidad de la Academy.", legal: "Leer los términos y la privacidad", submit: "Crear cuenta", have: "¿Ya tienes cuenta?", login: "Entrar" },
  login: { title: "Entrar", email: "Correo electrónico", password: "Contraseña", submit: "Entrar", forgot: "¿Olvidaste tu contraseña?", none: "¿Aún no tienes cuenta?", signup: "Crea una" },
  forgot: { title: "Restablecer la contraseña", intro: "Escribe tu correo. Si existe una cuenta, enviamos un enlace válido durante una hora.", submit: "Enviar el enlace", sent: "Si existe una cuenta con esa dirección, el enlace va en camino.", back: "Volver a entrar" },
  reset: { title: "Elige una nueva contraseña", password: "Nueva contraseña", submit: "Guardar contraseña", done: "Contraseña cambiada. Entra con la nueva.", invalid: "Este enlace ha caducado o ya se usó. Pide uno nuevo." },
  verify: { confirm: "Confirmar mi correo", ok: "Tu correo está confirmado. Ya puedes comprar el curso.", invalid: "Este enlace ha caducado o ya se usó.", resend: "Enviarme un nuevo enlace", sent: "Un nuevo enlace de confirmación va en camino.", pending: "Confirma tu correo para comprar el curso." },
  errors: {
    invalid_input: "Revisa los campos e inténtalo de nuevo.",
    invalid_email: "Ese correo no parece correcto.",
    too_short: "La contraseña necesita al menos 10 caracteres.",
    too_long: "La contraseña es demasiado larga.",
    too_weak: "Elige una contraseña menos repetitiva.",
    consent: "Debes aceptar los términos para crear la cuenta.",
    exists: "No se pudo crear la cuenta con esos datos. Prueba a entrar o a restablecer la contraseña.",
    bad_login: "Correo o contraseña incorrectos.",
    locked: "Demasiados intentos. Prueba de nuevo en 15 minutos.",
    rate_limited: "Demasiadas solicitudes. Prueba de nuevo en unos minutos.",
    unavailable: "La Academy aún no está abierta.",
    generic: "Algo ha ido mal. Inténtalo de nuevo.",
  },
  mail: {
    verifySubject: "Confirma tu correo en SOJI Academy",
    verifyBody: "Hola {name},\n\nConfirma tu correo para terminar de crear tu cuenta en SOJI Academy. El enlace vale 24 horas:\n\n{url}\n\nSi no creaste esta cuenta, ignora este mensaje.",
    resetSubject: "Restablecer la contraseña de SOJI Academy",
    resetBody: "Hola {name},\n\nUsa este enlace para elegir una nueva contraseña. Vale una hora y solo se puede usar una vez:\n\n{url}\n\nSi no lo pediste, ignora este mensaje; tu contraseña sigue igual.",
    reminderSubject: "El primer paso de SOJI Academy lleva 10 minutos",
    reminderBody: "Hola {name},\n\nCreaste tu cuenta en SOJI Academy pero aún no has hecho el primer paso. Lleva unos 10 minutos y es gratis:\n\n{url}\n\nEste es el único recordatorio que enviamos.",
  },
};

export const AUTH_COPY: Record<AcademyLocale, AuthCopy> = { en, pt, es };
