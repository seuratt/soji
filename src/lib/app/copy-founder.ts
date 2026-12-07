import type { AppLocale } from "./copy";

/**
 * Founder seat on the plan page and the "link another e-mail" flow (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §5.1).
 * Placeholders: {price} group price per month, {open} price open now, {days} days left, {deadline} end of the window,
 * {account} masked account e-mail.
 */
type Copy = {
  title: string;
  holds: string;
  window: string;
  windowLast: string;
  closing: string;
  awaitingNotice: string;
  forfeited: string;
  invite: string;
  inviteConsent: string;
  inviteCta: string;
  inviteSent: string;
  linkQ: string;
  linkLabel: string;
  linkCta: string;
  linkSent: string;
  rate: string;
  error: string;
  /** Public launch (QA 2026-12-07): a stale "Reserve a founder seat" button for an account not on the list. */
  launched: string;
  /** APP-555 (D4/D5): the group-1 Black Friday free month, on the plan page and in Stripe Checkout. */
  bonus: { plan: string; applied: string; removed: string; checkoutMonth: string; checkoutYear: string; deadlineGeneric: string };
  linkMail: { subject: string; body: string; ignore: string; button: string };
  linkPage: { title: string; pending: string; cta: string; linked: string; expired: string; invalid: string; back: string };
};

export const FOUNDER_COPY: Record<AppLocale, Copy> = {
  en: {
    title: "Founder seat",
    holds: "You hold a founder seat: {price} a month for as long as your subscription stays active.",
    window: "Your free week is over. Activate your subscription by {deadline} ({days} days left) to keep {price} a month. Until then your account is read-only.",
    windowLast: "Last day: activate your subscription by {deadline} to keep {price} a month. After that the seat is released.",
    closing: "We’re checking whether a payment is pending before we close your founder offer.",
    awaitingNotice: "Your founder price is still reserved. We’ll email you when the 72 hours to subscribe begin.",
    forfeited: "Your original founder offer has ended. If you subscribe now, the price is the one open today: {open} a month.",
    invite: "Founder seats are open at {open} a month, and the price holds for as long as your subscription stays active. Reserve one with your account e-mail.",
    inviteConsent: "We send one e-mail to confirm the seat. Nothing else is added to your account.",
    inviteCta: "Reserve a founder seat",
    inviteSent: "Check your inbox: open the link in the e-mail to confirm the seat.",
    linkQ: "Joined the founder list with another e-mail?",
    linkLabel: "E-mail you used on the list",
    linkCta: "Send link",
    linkSent: "If that e-mail holds a seat, it got a link. Open it to move the seat to this account.",
    rate: "Too many tries. Try again in an hour.",
    error: "Something went wrong. Try again.",
    launched: "SOJI Pro is open: founder seats are closed. Choose your plan on this page.",
    bonus: {
      plan: "Founder group 1: if you subscribe by {deadline}, you pay the 1st month and the 2nd is on us. On the yearly plan, your year lasts 13 months. Applied automatically, no codes. Cancelling or asking for a refund in the 1st month removes it.",
      applied: "Your founder free month is applied.",
      removed: "Your founder free month was removed because the subscription was cancelled or refunded in the 1st month. Undoing the cancel does not bring it back.",
      checkoutMonth: "Founder group 1: because you subscribe by {deadline}, you pay the 1st month today and the 2nd is on us. It is applied automatically after this payment; cancelling or a refund in the 1st month removes it.",
      checkoutYear: "Founder group 1: because you subscribe by {deadline}, your year lasts 13 months. You pay the year today and the renewal moves one month later, automatically after this payment; cancelling or a refund in the 1st year removes it.",
      deadlineGeneric: "3 days after your 7-day trial ends",
    },
    linkMail: {
      subject: "Link your SOJI founder seat to your account",
      body: "Someone signed in to SOJI as {account} asked to use the founder seat of this e-mail. If that was you, open the link and press the button.",
      ignore: "If it was not you, ignore this e-mail: nothing changes. The link stops working in 72 hours.",
      button: "Link my seat",
    },
    linkPage: {
      title: "Link your founder seat",
      pending: "Use the founder seat of this list e-mail on the SOJI account {account}?",
      cta: "Link my seat",
      linked: "Done. The account now pays your founder price.",
      expired: "This link has expired. Ask for a new one on your plan page.",
      invalid: "This link is not valid.",
      back: "Open SOJI",
    },
  },
  pt: {
    title: "Lugar de fundador",
    holds: "Tens um lugar de fundador: {price} por mês enquanto a subscrição estiver ativa.",
    window: "A tua semana grátis acabou. Ativa a tua subscrição até {deadline} (faltam {days} dias) para manteres {price} por mês. Até lá, a conta fica só de leitura.",
    windowLast: "Último dia: ativa a tua subscrição até {deadline} para manteres {price} por mês. Depois disso, o lugar é libertado.",
    closing: "Estamos a verificar se há um pagamento pendente antes de fechar a tua oferta de fundador.",
    awaitingNotice: "O teu preço de fundador continua reservado. Avisamos-te por e-mail quando começarem as 72 horas para subscreveres.",
    forfeited: "A tua oferta original de fundador terminou. Se subscreveres agora, o preço é o que está aberto hoje: {open} por mês.",
    invite: "Há lugares de fundador abertos a {open} por mês, e o preço mantém-se enquanto a subscrição estiver ativa. Reserva um com o e-mail da tua conta.",
    inviteConsent: "Enviamos um e-mail para confirmares o lugar. Nada mais é acrescentado à tua conta.",
    inviteCta: "Reservar lugar de fundador",
    inviteSent: "Vê o teu e-mail: abre o link para confirmares o lugar.",
    linkQ: "Inscreveste-te na lista de fundadores com outro e-mail?",
    linkLabel: "E-mail que usaste na lista",
    linkCta: "Enviar link",
    linkSent: "Se esse e-mail tiver um lugar, recebeu um link. Abre-o para passares o lugar para esta conta.",
    rate: "Demasiadas tentativas. Tenta daqui a uma hora.",
    error: "Algo correu mal. Tenta outra vez.",
    launched: "O SOJI Pro já abriu: os lugares de fundador fecharam. Escolhe o teu plano nesta página.",
    bonus: {
      plan: "Grupo 1 de fundadores: se subscreveres até {deadline}, pagas o 1.º mês e o 2.º é por nossa conta. No plano anual, o teu ano dura 13 meses. É aplicado automaticamente, sem códigos. Cancelar ou pedir reembolso no 1.º mês retira-o.",
      applied: "O teu mês grátis de fundador já está aplicado.",
      removed: "O teu mês grátis de fundador foi retirado porque a subscrição foi cancelada ou reembolsada no 1.º mês. Anular o cancelamento não o devolve.",
      checkoutMonth: "Grupo 1 de fundadores: como subscreves até {deadline}, pagas hoje o 1.º mês e o 2.º é por nossa conta. É aplicado automaticamente depois deste pagamento; cancelar ou pedir reembolso no 1.º mês retira-o.",
      checkoutYear: "Grupo 1 de fundadores: como subscreves até {deadline}, o teu ano dura 13 meses. Pagas hoje o ano e a renovação passa um mês para a frente, automaticamente depois deste pagamento; cancelar ou pedir reembolso no 1.º ano retira-o.",
      deadlineGeneric: "3 dias depois do fim dos teus 7 dias de teste",
    },
    linkMail: {
      subject: "Liga o teu lugar de fundador SOJI à tua conta",
      body: "Alguém com sessão iniciada no SOJI como {account} pediu para usar o lugar de fundador deste e-mail. Se foste tu, abre o link e carrega no botão.",
      ignore: "Se não foste tu, ignora este e-mail: nada muda. O link deixa de funcionar daqui a 72 horas.",
      button: "Ligar o meu lugar",
    },
    linkPage: {
      title: "Liga o teu lugar de fundador",
      pending: "Usar o lugar de fundador deste e-mail da lista na conta SOJI {account}?",
      cta: "Ligar o meu lugar",
      linked: "Feito. A conta passa a pagar o teu preço de fundador.",
      expired: "Este link expirou. Pede um novo na página do teu plano.",
      invalid: "Este link não é válido.",
      back: "Abrir o SOJI",
    },
  },
  es: {
    title: "Plaza de fundador",
    holds: "Tienes una plaza de fundador: {price} al mes mientras la suscripción siga activa.",
    window: "Tu semana gratis ha terminado. Activa tu suscripción antes del {deadline} (quedan {days} días) para mantener {price} al mes. Hasta entonces, la cuenta queda en solo lectura.",
    windowLast: "Último día: activa tu suscripción antes del {deadline} para mantener {price} al mes. Después, la plaza se libera.",
    closing: "Estamos comprobando si hay un pago pendiente antes de cerrar tu oferta de fundador.",
    awaitingNotice: "Tu precio de fundador sigue reservado. Te avisaremos por correo cuando empiecen las 72 horas para suscribirte.",
    forfeited: "Tu oferta original de fundador ha terminado. Si te suscribes ahora, el precio es el que está abierto hoy: {open} al mes.",
    invite: "Hay plazas de fundador abiertas a {open} al mes, y el precio se mantiene mientras la suscripción siga activa. Reserva una con el correo de tu cuenta.",
    inviteConsent: "Te enviamos un correo para confirmar la plaza. No se añade nada más a tu cuenta.",
    inviteCta: "Reservar plaza de fundador",
    inviteSent: "Revisa tu correo: abre el enlace para confirmar la plaza.",
    linkQ: "¿Te apuntaste a la lista de fundadores con otro correo?",
    linkLabel: "Correo que usaste en la lista",
    linkCta: "Enviar enlace",
    linkSent: "Si ese correo tiene plaza, ha recibido un enlace. Ábrelo para pasar la plaza a esta cuenta.",
    rate: "Demasiados intentos. Prueba dentro de una hora.",
    error: "Algo ha fallado. Inténtalo de nuevo.",
    launched: "SOJI Pro ya está abierto: las plazas de fundador están cerradas. Elige tu plan en esta página.",
    bonus: {
      plan: "Grupo 1 de fundadores: si te suscribes hasta {deadline}, pagas el 1.er mes y el 2.º corre de nuestra cuenta. En el plan anual, tu año dura 13 meses. Se aplica automáticamente, sin códigos. Cancelar o pedir un reembolso en el 1.er mes lo retira.",
      applied: "Tu mes gratis de fundador ya está aplicado.",
      removed: "Tu mes gratis de fundador se retiró porque la suscripción se canceló o se reembolsó en el 1.er mes. Anular la cancelación no lo devuelve.",
      checkoutMonth: "Grupo 1 de fundadores: como te suscribes hasta {deadline}, pagas hoy el 1.er mes y el 2.º corre de nuestra cuenta. Se aplica automáticamente después de este pago; cancelar o un reembolso en el 1.er mes lo retira.",
      checkoutYear: "Grupo 1 de fundadores: como te suscribes hasta {deadline}, tu año dura 13 meses. Pagas hoy el año y la renovación se mueve un mes, automáticamente después de este pago; cancelar o un reembolso en el 1.er año lo retira.",
      deadlineGeneric: "3 días después del fin de tus 7 días de prueba",
    },
    linkMail: {
      subject: "Vincula tu plaza de fundador SOJI a tu cuenta",
      body: "Alguien con sesión iniciada en SOJI como {account} ha pedido usar la plaza de fundador de este correo. Si has sido tú, abre el enlace y pulsa el botón.",
      ignore: "Si no has sido tú, ignora este correo: no cambia nada. El enlace deja de funcionar en 72 horas.",
      button: "Vincular mi plaza",
    },
    linkPage: {
      title: "Vincula tu plaza de fundador",
      pending: "¿Usar la plaza de fundador de este correo de la lista en la cuenta SOJI {account}?",
      cta: "Vincular mi plaza",
      linked: "Hecho. La cuenta pasa a pagar tu precio de fundador.",
      expired: "Este enlace ha caducado. Pide uno nuevo en la página de tu plan.",
      invalid: "Este enlace no es válido.",
      back: "Abrir SOJI",
    },
  },
};

export const fillFounder = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
