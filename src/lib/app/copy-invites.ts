import type { AppLocale } from "./copy";

/**
 * Invites (spec ESPECIFICACAO_CONVITES_2026-12-07). Honest copy: the inviter gets 1 free month when the friend makes their
 * first Pro payment; nothing is promised to the friend (the share text only says what SOJI is). The inviter sees each
 * invite's state, never the friend's name or e-mail. PT-PT and EN first; ES follows the existing App pattern.
 */
export type InvitesCopy = {
  menu: string;
  card: { title: string; body: string; cta: string; close: string; closed: string };
  page: {
    title: string;
    description: string;
    launchTitle: string;
    launch: string;
    linkTitle: string;
    label: string;
    copy: string;
    copied: string;
    creating: string;
    error: string;
    retry: string;
    share: string;
    shareNative: string;
    whatsapp: string;
    linkedin: string;
    email: string;
    shareText: string;
    shareSubject: string;
    statsLabel: string;
    earned: string;
    earnedSub: string;
    thisMonth: string;
    thisMonthValue: string;
    paying: string;
    cancelling: string;
    notPaying: string;
    listTitle: string;
    listMeta: string;
    emptyTitle: string;
    empty: string;
    rowTitle: string;
    signedUpOn: string;
    states: {
      signedUp: string;
      paid: string;
      paidWaiting: string;
      rewarded: string;
      rewardedApplied: string;
      rewardedKept: string;
      rewardedDays: string;
      notCounted: string;
    };
    reasons: { same_person: string; same_payment: string; refunded: string; disputed: string; deleted: string; inactive: string; other: string };
    howTitle: string;
    rules: string[];
  };
  progress: { title: string; intro: string; open: string };
};

const PT: InvitesCopy = {
  menu: "Convidar amigos",
  card: {
    title: "Convida amigos para a SOJI",
    body: "Ganhas 1 mês de Pro grátis por cada pessoa que convidares e que faça o primeiro pagamento do Pro.",
    cta: "Ver o meu link",
    close: "Fechar o cartão de convites",
    closed: "Cartão fechado. Encontras os convites no menu da conta.",
  },
  page: {
    title: "Convidar amigos",
    description: "Partilha o teu link. Por cada pessoa que crie conta com ele e faça o primeiro pagamento do Pro, ganhas 1 mês grátis.",
    launchTitle: "Os convites começam com o lançamento",
    launch: "Os convites começam quando os pagamentos da SOJI Pro forem lançados. Nessa altura, o teu link aparece aqui.",
    linkTitle: "O teu link",
    label: "O teu link de convite",
    copy: "Copiar link",
    copied: "Link copiado.",
    creating: "A preparar o teu link…",
    error: "Não foi possível preparar o link.",
    retry: "Tentar outra vez",
    share: "Partilhar por",
    shareNative: "Partilhar",
    whatsapp: "WhatsApp",
    linkedin: "LinkedIn",
    email: "Email",
    shareText: "Estou a usar a SOJI para organizar a minha procura de trabalho remoto. Se quiseres experimentar, cria conta aqui:",
    shareSubject: "A SOJI, para procurar trabalho remoto",
    statsLabel: "Os teus convites em números",
    earned: "Meses ganhos",
    earnedSub: "{applied} aplicados · {kept} guardados",
    thisMonth: "Este mês",
    thisMonthValue: "{n} de {limit}",
    paying: "Já pagas o Pro: cada mês ganho é somado à tua próxima renovação.",
    cancelling: "Cancelaste a renovação: cada mês ganho prolonga o fim da tua subscrição em 1 mês.",
    notPaying: "Ainda não pagas o Pro: os meses ganhos ficam guardados e aplicam-se quando começares a pagar.",
    listTitle: "Os teus convites",
    listMeta: "Só o estado, nunca o nome ou o email",
    emptyTitle: "Ainda não tens convites",
    empty: "Quando alguém criar conta com o teu link, aparece aqui.",
    rowTitle: "Convite {n}",
    signedUpOn: "Registo a {date}",
    states: {
      signedUp: "Registou-se",
      paid: "Ativou o Pro",
      paidWaiting: "Vai contar num mês com vaga (máximo 3 por mês)",
      rewarded: "Premiado: 1 mês grátis",
      rewardedApplied: "Somado à tua renovação",
      rewardedKept: "Guardado para quando pagares",
      rewardedDays: "Premiado: {days} dias de Pro",
      notCounted: "Não contou",
    },
    reasons: {
      same_person: "Parece ser a mesma pessoa que tu ou que outro convite",
      same_payment: "Mesmo meio de pagamento que tu ou que outro convite",
      refunded: "O primeiro pagamento foi reembolsado",
      disputed: "O primeiro pagamento foi contestado",
      deleted: "A conta foi apagada",
      inactive: "Não cumpriu a regra anterior a tempo",
      other: "Não cumpriu as regras",
    },
    howTitle: "Como funciona",
    rules: [
      "Ganhas 1 mês grátis quando a pessoa que convidaste faz o primeiro pagamento do Pro.",
      "Se já pagas, o mês é somado à tua próxima renovação. Se ainda não pagas, fica guardado e aplica-se quando começares a pagar.",
      "No máximo 3 meses ganhos por mês do calendário. Os seguintes contam num mês com vaga.",
      "Não contam: a mesma pessoa (mesma rede e mesmo dispositivo, ou o mesmo e-mail escrito de outra forma, como com +etiqueta ou pontos no Gmail) nem quem paga com o mesmo cartão ou conta de pagamento que tu ou que outro convite.",
      "Se o primeiro pagamento for reembolsado (no todo ou em parte) ou contestado nos 14 dias seguintes, o mês é anulado, se ainda não tiver começado. Uma contestação anula o mês mesmo que depois seja resolvida a favor da SOJI.",
      "A SOJI não envia nada às pessoas que convidas: só partilhas o teu link.",
    ],
  },
  progress: {
    title: "Convidar amigos",
    intro: "Ganhas 1 mês de Pro grátis por cada pessoa que convidares e que faça o primeiro pagamento do Pro.",
    open: "Ver os meus convites",
  },
};

const EN: InvitesCopy = {
  menu: "Invite friends",
  card: {
    title: "Invite friends to SOJI",
    body: "You get 1 free month of Pro for each person you invite who makes their first Pro payment.",
    cta: "See my link",
    close: "Close the invites card",
    closed: "Card closed. You'll find invites in the account menu.",
  },
  page: {
    title: "Invite friends",
    description: "Share your link. For each person who signs up with it and makes their first Pro payment, you get 1 free month.",
    launchTitle: "Invites start at launch",
    launch: "Invites start when SOJI Pro payments launch. Your link will show here then.",
    linkTitle: "Your link",
    label: "Your invite link",
    copy: "Copy link",
    copied: "Link copied.",
    creating: "Getting your link ready…",
    error: "Couldn't get your link ready.",
    retry: "Try again",
    share: "Share via",
    shareNative: "Share",
    whatsapp: "WhatsApp",
    linkedin: "LinkedIn",
    email: "E-mail",
    shareText: "I'm using SOJI to organise my remote job search. If you'd like to try it, sign up here:",
    shareSubject: "SOJI, for finding remote work",
    statsLabel: "Your invites in numbers",
    earned: "Months earned",
    earnedSub: "{applied} applied · {kept} kept",
    thisMonth: "This month",
    thisMonthValue: "{n} of {limit}",
    paying: "You already pay for Pro: each month you earn is added to your next renewal.",
    cancelling: "You cancelled the renewal: each month you earn moves the end of your subscription 1 month later.",
    notPaying: "You don't pay for Pro yet: the months you earn are kept and used when you start paying.",
    listTitle: "Your invites",
    listMeta: "Only the status, never the name or e-mail",
    emptyTitle: "No invites yet",
    empty: "When someone signs up with your link, they'll show here.",
    rowTitle: "Invite {n}",
    signedUpOn: "Signed up on {date}",
    states: {
      signedUp: "Signed up",
      paid: "Started Pro",
      paidWaiting: "Will count in a month with room (up to 3 a month)",
      rewarded: "Rewarded: 1 free month",
      rewardedApplied: "Added to your renewal",
      rewardedKept: "Kept for when you pay",
      rewardedDays: "Rewarded: {days} days of Pro",
      notCounted: "Didn't count",
    },
    reasons: {
      same_person: "Looks like the same person as you or another invite",
      same_payment: "Same payment method as you or another invite",
      refunded: "The first payment was refunded",
      disputed: "The first payment was disputed",
      deleted: "The account was deleted",
      inactive: "Didn't meet the earlier rule in time",
      other: "Didn't meet the rules",
    },
    howTitle: "How it works",
    rules: [
      "You get 1 free month when the person you invited makes their first Pro payment.",
      "If you already pay, the month is added to your next renewal. If you don't pay yet, it's kept and used when you start paying.",
      "Up to 3 months earned per calendar month. Any more count in a month with room.",
      "These don't count: the same person (same network and same device, or the same e-mail written another way, like with a +tag or dots in Gmail), or someone paying with the same card or payment account as you or another invite.",
      "If the first payment is refunded (fully or partly) or disputed within 14 days, the month is cancelled, as long as it hasn't started. A dispute cancels the month even if it is later resolved in SOJI's favour.",
      "SOJI never sends anything to the people you invite: you just share your link.",
    ],
  },
  progress: {
    title: "Invite friends",
    intro: "You get 1 free month of Pro for each person you invite who makes their first Pro payment.",
    open: "See my invites",
  },
};

const ES: InvitesCopy = {
  menu: "Invitar amigos",
  card: {
    title: "Invita a amigos a SOJI",
    body: "Ganas 1 mes de Pro gratis por cada persona que invites y que haga su primer pago de Pro.",
    cta: "Ver mi enlace",
    close: "Cerrar la tarjeta de invitaciones",
    closed: "Tarjeta cerrada. Encontrarás las invitaciones en el menú de la cuenta.",
  },
  page: {
    title: "Invitar amigos",
    description: "Comparte tu enlace. Por cada persona que cree una cuenta con él y haga su primer pago de Pro, ganas 1 mes gratis.",
    launchTitle: "Las invitaciones empiezan con el lanzamiento",
    launch: "Las invitaciones empiezan cuando se lancen los pagos de SOJI Pro. Entonces tu enlace aparecerá aquí.",
    linkTitle: "Tu enlace",
    label: "Tu enlace de invitación",
    copy: "Copiar enlace",
    copied: "Enlace copiado.",
    creating: "Preparando tu enlace…",
    error: "No se ha podido preparar el enlace.",
    retry: "Intentar de nuevo",
    share: "Compartir por",
    shareNative: "Compartir",
    whatsapp: "WhatsApp",
    linkedin: "LinkedIn",
    email: "E-mail",
    shareText: "Estoy usando SOJI para organizar mi búsqueda de trabajo remoto. Si quieres probarlo, crea tu cuenta aquí:",
    shareSubject: "SOJI, para buscar trabajo remoto",
    statsLabel: "Tus invitaciones en números",
    earned: "Meses ganados",
    earnedSub: "{applied} aplicados · {kept} guardados",
    thisMonth: "Este mes",
    thisMonthValue: "{n} de {limit}",
    paying: "Ya pagas Pro: cada mes ganado se suma a tu próxima renovación.",
    cancelling: "Cancelaste la renovación: cada mes ganado retrasa 1 mes el final de tu suscripción.",
    notPaying: "Todavía no pagas Pro: los meses ganados se guardan y se aplican cuando empieces a pagar.",
    listTitle: "Tus invitaciones",
    listMeta: "Solo el estado, nunca el nombre ni el e-mail",
    emptyTitle: "Todavía no tienes invitaciones",
    empty: "Cuando alguien cree una cuenta con tu enlace, aparecerá aquí.",
    rowTitle: "Invitación {n}",
    signedUpOn: "Registro el {date}",
    states: {
      signedUp: "Se registró",
      paid: "Activó Pro",
      paidWaiting: "Contará en un mes con hueco (máximo 3 al mes)",
      rewarded: "Premiada: 1 mes gratis",
      rewardedApplied: "Sumado a tu renovación",
      rewardedKept: "Guardado para cuando pagues",
      rewardedDays: "Premiada: {days} días de Pro",
      notCounted: "No contó",
    },
    reasons: {
      same_person: "Parece la misma persona que tú o que otra invitación",
      same_payment: "Mismo medio de pago que tú o que otra invitación",
      refunded: "El primer pago se reembolsó",
      disputed: "El primer pago se disputó",
      deleted: "La cuenta se eliminó",
      inactive: "No cumplió la regla anterior a tiempo",
      other: "No cumplió las reglas",
    },
    howTitle: "Cómo funciona",
    rules: [
      "Ganas 1 mes gratis cuando la persona que invitaste hace su primer pago de Pro.",
      "Si ya pagas, el mes se suma a tu próxima renovación. Si todavía no pagas, se guarda y se aplica cuando empieces a pagar.",
      "Como máximo 3 meses ganados por mes natural. Los siguientes cuentan en un mes con hueco.",
      "No cuentan: la misma persona (misma red y mismo dispositivo, o el mismo e-mail escrito de otra forma, como con +etiqueta o puntos en Gmail) ni quien paga con la misma tarjeta o cuenta de pago que tú o que otra invitación.",
      "Si el primer pago se reembolsa (total o parcialmente) o se disputa en los 14 días siguientes, el mes se anula, siempre que no haya empezado. Una disputa anula el mes aunque después se resuelva a favor de SOJI.",
      "SOJI no envía nada a las personas que invitas: solo compartes tu enlace.",
    ],
  },
  progress: {
    title: "Invitar amigos",
    intro: "Ganas 1 mes de Pro gratis por cada persona que invites y que haga su primer pago de Pro.",
    open: "Ver mis invitaciones",
  },
};

export const INVITES_COPY: Record<AppLocale, InvitesCopy> = { pt: PT, en: EN, es: ES };
