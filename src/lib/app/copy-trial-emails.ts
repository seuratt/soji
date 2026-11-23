import type { AppLocale } from "./copy";
import type { NoticeKind } from "@/lib/pro/window";

/**
 * Free-week and founder-window e-mails (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §5.1). Service e-mails (DEC-14):
 * plain facts, the date, the price and one button to the plan page. No "guaranteed", no pressure lines.
 *
 * Placeholders: {date} end of the free week, {deadline} end of the founder window, {price} the person's group price per month,
 * {open} the price open now per month, {normal} the normal price per month.
 */
type Mail = { subject: string; heading: string; body: string };
type Copy = Record<NoticeKind, Mail> & {
  /** Extra paragraph for trial_ends_soon when the person holds a founder seat. */
  soonFounder: string;
  /** Extra paragraph for trial_ended when a founder group is still open and the person is not on the list (DEC-9). */
  endedInvite: string;
  button: string;
};

export const TRIAL_EMAIL_COPY: Record<AppLocale, Copy> = {
  en: {
    trial_ends_soon: {
      subject: "Your free week of SOJI Pro ends in 2 days",
      heading: "Your free week ends on {date}",
      body: "Your 7 free days of SOJI Pro end on {date}.\n\nAfter that your account becomes read-only: you can still see everything you saved, but you cannot add or change anything. Nothing is deleted.\n\nTo keep using everything, activate your subscription on your plan page. SOJI Pro costs {normal} a month.",
    },
    trial_ended: {
      subject: "Your free week of SOJI Pro has ended",
      heading: "Your free week has ended",
      body: "Your 7 free days of SOJI Pro are over. Your account is now read-only: everything you saved is still there, but you cannot add or change anything.\n\nWhenever you want to carry on, start SOJI Pro on your plan page ({normal} a month).",
    },
    window_day1: {
      subject: "3 days to keep your founder price ({price}/month)",
      heading: "You have 3 days to keep {price} a month",
      body: "Your 7 free days are over, and you hold a seat in the SOJI Pro founder group.\n\nIf you activate your subscription in the next 72 hours, you pay {price} a month for as long as your subscription stays active.\n\nAfter the 72 hours the seat is released and the price becomes the one open at that time. Until you subscribe, your account is read-only: nothing is deleted.",
    },
    window_day2: {
      subject: "2 days left to keep {price}/month",
      heading: "2 days left to keep {price} a month",
      body: "A reminder: your founder seat holds {price} a month until {deadline}.\n\nActivate your subscription on your plan page before then to keep it. Your account stays read-only until you do.",
    },
    window_day3: {
      subject: "Last day to keep {price}/month",
      heading: "Today is the last day for your founder price",
      body: "Your founder seat holds {price} a month until {deadline}. After that it is released and does not come back.\n\nIf you want to keep it, activate your subscription on your plan page today.",
    },
    window_forfeit: {
      subject: "Your SOJI Pro founder seat has been released",
      heading: "Your founder seat has been released",
      body: "The 3 days to keep your founder price ended on {deadline} without an active subscription, so the seat has been released.\n\nYour account and everything you saved are still here, read-only. If you subscribe later, the price is the one open at that moment: today {open} a month.",
    },
    soonFounder: "Your free week ends on {date}. Your account then becomes read-only. Look out for a separate email with the 72-hour window to activate your subscription at your founder price of {price} a month.",
    endedInvite: "Founder seats are still open at {open} a month. You can reserve one from your plan page; the price holds for as long as your subscription stays active.",
    button: "Open my plan",
  },
  pt: {
    trial_ends_soon: {
      subject: "A tua semana grátis do SOJI Pro acaba em 2 dias",
      heading: "A tua semana grátis acaba a {date}",
      body: "Os teus 7 dias grátis do SOJI Pro acabam a {date}.\n\nDepois disso, a conta passa a só leitura: continuas a ver tudo o que guardaste, mas não podes acrescentar nem alterar nada. Nada é apagado.\n\nPara continuares a usar tudo, ativa a tua subscrição na página do teu plano. O SOJI Pro custa {normal} por mês.",
    },
    trial_ended: {
      subject: "A tua semana grátis do SOJI Pro acabou",
      heading: "A tua semana grátis acabou",
      body: "Os teus 7 dias grátis do SOJI Pro acabaram. A conta está agora em só leitura: tudo o que guardaste continua lá, mas não podes acrescentar nem alterar nada.\n\nQuando quiseres continuar, ativa o SOJI Pro na página do teu plano ({normal} por mês).",
    },
    window_day1: {
      subject: "3 dias para manter o teu preço de fundador ({price}/mês)",
      heading: "Tens 3 dias para manter {price} por mês",
      body: "Os teus 7 dias grátis acabaram e tens lugar no grupo de fundadores do SOJI Pro.\n\nSe ativares a tua subscrição nas próximas 72 horas, pagas {price} por mês enquanto a subscrição estiver ativa.\n\nDepois das 72 horas, o lugar é libertado e o preço passa a ser o que estiver aberto nesse momento. Até subscreveres, a conta fica só de leitura: nada é apagado.",
    },
    window_day2: {
      subject: "Faltam 2 dias para manter {price}/mês",
      heading: "Faltam 2 dias para manter {price} por mês",
      body: "Um lembrete: o teu lugar de fundador guarda {price} por mês até {deadline}.\n\nAtiva a tua subscrição na página do teu plano antes disso para o manteres. Até lá, a conta continua só de leitura.",
    },
    window_day3: {
      subject: "Último dia para manter {price}/mês",
      heading: "Hoje é o último dia do teu preço de fundador",
      body: "O teu lugar de fundador guarda {price} por mês até {deadline}. Depois disso é libertado e não volta.\n\nSe o quiseres manter, adiciona hoje um método de pagamento na página do teu plano.",
    },
    window_forfeit: {
      subject: "O teu lugar de fundador do SOJI Pro foi libertado",
      heading: "O teu lugar de fundador foi libertado",
      body: "Os 3 dias para manter o teu preço de fundador acabaram a {deadline} sem uma subscrição ativa, por isso o lugar foi libertado.\n\nA tua conta e tudo o que guardaste continuam aqui, em só leitura. Se subscreveres mais tarde, o preço é o que estiver aberto nesse momento: hoje, {open} por mês.",
    },
    soonFounder: "A tua semana grátis acaba a {date}. A conta passa a só leitura. Depois, enviamos-te outro e-mail com o prazo de 72 horas para ativares a subscrição ao teu preço de fundador de {price} por mês.",
    endedInvite: "Ainda há lugares de fundador a {open} por mês. Podes reservar um na página do teu plano; o preço mantém-se enquanto a subscrição estiver ativa.",
    button: "Abrir o meu plano",
  },
  es: {
    trial_ends_soon: {
      subject: "Tu semana gratis de SOJI Pro termina en 2 días",
      heading: "Tu semana gratis termina el {date}",
      body: "Tus 7 días gratis de SOJI Pro terminan el {date}.\n\nDespués, la cuenta pasa a solo lectura: sigues viendo todo lo que guardaste, pero no puedes añadir ni cambiar nada. No se borra nada.\n\nPara seguir usándolo todo, activa tu suscripción en la página de tu plan. SOJI Pro cuesta {normal} al mes.",
    },
    trial_ended: {
      subject: "Tu semana gratis de SOJI Pro ha terminado",
      heading: "Tu semana gratis ha terminado",
      body: "Tus 7 días gratis de SOJI Pro han terminado. La cuenta está ahora en solo lectura: todo lo que guardaste sigue ahí, pero no puedes añadir ni cambiar nada.\n\nCuando quieras continuar, activa SOJI Pro en la página de tu plan ({normal} al mes).",
    },
    window_day1: {
      subject: "3 días para mantener tu precio de fundador ({price}/mes)",
      heading: "Tienes 3 días para mantener {price} al mes",
      body: "Tus 7 días gratis han terminado y tienes plaza en el grupo de fundadores de SOJI Pro.\n\nSi activas tu suscripción en las próximas 72 horas, pagas {price} al mes mientras la suscripción siga activa.\n\nDespués de las 72 horas, la plaza se libera y el precio pasa a ser el que esté abierto en ese momento. Hasta que te suscribas, la cuenta queda en solo lectura: no se borra nada.",
    },
    window_day2: {
      subject: "Quedan 2 días para mantener {price}/mes",
      heading: "Quedan 2 días para mantener {price} al mes",
      body: "Un recordatorio: tu plaza de fundador guarda {price} al mes hasta el {deadline}.\n\nActiva tu suscripción en la página de tu plan antes de esa fecha para mantenerla. Hasta entonces, la cuenta sigue en solo lectura.",
    },
    window_day3: {
      subject: "Último día para mantener {price}/mes",
      heading: "Hoy es el último día de tu precio de fundador",
      body: "Tu plaza de fundador guarda {price} al mes hasta el {deadline}. Después se libera y no vuelve.\n\nSi quieres mantenerla, añade hoy un método de pago en la página de tu plan.",
    },
    window_forfeit: {
      subject: "Tu plaza de fundador de SOJI Pro se ha liberado",
      heading: "Tu plaza de fundador se ha liberado",
      body: "Los 3 días para mantener tu precio de fundador terminaron el {deadline} sin método de pago, así que la plaza se ha liberado.\n\nTu cuenta y todo lo que guardaste siguen aquí, en solo lectura. Si te suscribes más adelante, el precio es el que esté abierto en ese momento: hoy, {open} al mes.",
    },
    soonFounder: "Tu semana gratis termina el {date}. La cuenta pasa a solo lectura. Después te enviaremos otro correo con el plazo de 72 horas para activar la suscripción a tu precio de fundador de {price} al mes.",
    endedInvite: "Todavía quedan plazas de fundador a {open} al mes. Puedes reservar una en la página de tu plan; el precio se mantiene mientras la suscripción siga activa.",
    button: "Abrir mi plan",
  },
};

export const fillTrial = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);
