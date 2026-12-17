import type { AppLocale } from "@/lib/app/copy";

/**
 * CV-first wizard, inside the App (Pedro's test 17/12): the welcome after the e-mail code (Pro offer → 3 Avi screens → "now
 * you'll see your job") and the panel card that replaces the Pro sale when the offered message is already there.
 * Numbers come from the code (free week limit, plan credits); prices from Onda B.
 */
export type CvFirstAppCopy = {
  docTitle: string;
  offer: {
    say: string;
    tag: string;
    title: string;
    points: [string, string, string];
    main: string;
    perMonth: string;
    was: string;
    pass: string;
    noPrice: string;
    skip: string;
    note: string;
  };
  tour: {
    step: string;
    next: string;
    skip: string;
    screens: [{ say: string; body: string }, { say: string; body: string }, { say: string; body: string }];
  };
  intro: { say: string; body: string; bodyNoJob: string; cta: string; ctaNoJob: string };
  ready: { title: string; limits: string; limitsNoWeek: string; pro: string; cta: string };
};

const en: CvFirstAppCopy = {
  docTitle: "Welcome",
  offer: {
    say: "Your account is ready, {name}! Before we look at your job, one thing.",
    tag: "SOJI Pro",
    title: "Apply to more jobs, faster",
    points: ["Every job, with your % match on each one", "{credits} AI credits a month: a letter and message per job", "Alerts for new jobs that fit you"],
    main: "SOJI Pro · {price}",
    perMonth: "/month",
    was: "Was {was}",
    pass: "Or 7 days for {pass}",
    noPrice: "See SOJI Pro",
    skip: "Not now",
    note: "Cancel when you want. Money back within 14 days, no questions.",
  },
  tour: {
    step: "{n} of 3",
    next: "Next",
    skip: "Skip",
    screens: [
      { say: "These are your jobs.", body: "Real jobs that fit your CV. Each one shows how well you match and what the ad asks for." },
      { say: "I write with you.", body: "For each job, a cover letter and a message for the recruiter, written from your CV. You check everything before sending." },
      { say: "And I don't let you forget.", body: "Your applications stay in one place, with reminders to follow up." },
    ],
  },
  intro: {
    say: "Now, your job.",
    body: "We'll open {title} at {company}, with the message SOJI wrote for you. Read it, adjust it and apply.",
    bodyNoJob: "We'll open your jobs, already sorted for your CV.",
    cta: "See my job",
    ctaNoJob: "See my jobs",
  },
  ready: {
    title: "Your message is ready. With Pro there's more.",
    limits: "On the free plan you see {week} jobs a week and have {credits} AI credits a month (1 message = 1 credit).",
    limitsNoWeek: "This message was a gift. On the free plan you have {credits} AI credits a month (1 message = 1 credit).",
    pro: "With Pro: every job and your % match on each, unlimited, and {pro} AI credits a month.",
    cta: "See SOJI Pro",
  },
};

const pt: CvFirstAppCopy = {
  docTitle: "Bem-vindo",
  offer: {
    say: "A tua conta está pronta, {name}! Antes de vermos a tua vaga, uma coisa.",
    tag: "SOJI Pro",
    title: "Candidata-te a mais vagas, mais depressa",
    points: ["Todas as vagas, com o teu % de match em cada uma", "{credits} créditos IA por mês: carta e mensagem por vaga", "Alertas de vagas novas que encaixam em ti"],
    main: "SOJI Pro · {price}",
    perMonth: "/mês",
    was: "Antes {was}",
    pass: "Ou 7 dias por {pass}",
    noPrice: "Ver o SOJI Pro",
    skip: "Agora não",
    note: "Cancelas quando quiseres. Devolvemos o dinheiro até 14 dias, sem perguntas.",
  },
  tour: {
    step: "{n} de 3",
    next: "Seguinte",
    skip: "Saltar",
    screens: [
      { say: "Estas são as tuas vagas.", body: "Vagas reais que encaixam no teu CV. Cada uma mostra quanto encaixas e o que o anúncio pede." },
      { say: "Eu escrevo contigo.", body: "Para cada vaga, uma carta de apresentação e uma mensagem para o recrutador, a partir do teu CV. Revês tudo antes de enviar." },
      { say: "E não te deixo esquecer.", body: "As tuas candidaturas ficam num só sítio, com lembretes para fazer seguimento." },
    ],
  },
  intro: {
    say: "Agora, a tua vaga.",
    body: "Vamos abrir {title} na {company}, com a mensagem que a SOJI escreveu para ti. Lê, ajusta e candidata-te.",
    bodyNoJob: "Vamos abrir as tuas vagas, já ordenadas para o teu CV.",
    cta: "Ver a minha vaga",
    ctaNoJob: "Ver as minhas vagas",
  },
  ready: {
    title: "A tua mensagem está pronta. Com o Pro há mais.",
    limits: "No plano grátis vês {week} vagas por semana e tens {credits} créditos IA por mês (1 mensagem = 1 crédito).",
    limitsNoWeek: "Esta mensagem foi uma oferta. No plano grátis tens {credits} créditos IA por mês (1 mensagem = 1 crédito).",
    pro: "Com o Pro: todas as vagas e o teu % de match em cada uma, sem limite, e {pro} créditos IA por mês.",
    cta: "Ver o SOJI Pro",
  },
};

const es: CvFirstAppCopy = {
  docTitle: "Bienvenida",
  offer: {
    say: "¡Tu cuenta está lista, {name}! Antes de ver tu oferta, una cosa.",
    tag: "SOJI Pro",
    title: "Postúlate a más ofertas, más rápido",
    points: ["Todas las ofertas, con tu % de match en cada una", "{credits} créditos IA al mes: carta y mensaje por oferta", "Alertas de ofertas nuevas que encajan contigo"],
    main: "SOJI Pro · {price}",
    perMonth: "/mes",
    was: "Antes {was}",
    pass: "O 7 días por {pass}",
    noPrice: "Ver SOJI Pro",
    skip: "Ahora no",
    note: "Cancelas cuando quieras. Te devolvemos el dinero hasta 14 días, sin preguntas.",
  },
  tour: {
    step: "{n} de 3",
    next: "Siguiente",
    skip: "Saltar",
    screens: [
      { say: "Estas son tus ofertas.", body: "Ofertas reales que encajan con tu CV. Cada una muestra cuánto encajas y lo que pide el anuncio." },
      { say: "Yo escribo contigo.", body: "Para cada oferta, una carta de presentación y un mensaje para el reclutador, a partir de tu CV. Lo revisas todo antes de enviarlo." },
      { say: "Y no te dejo olvidar.", body: "Tus postulaciones quedan en un solo sitio, con recordatorios para hacer seguimiento." },
    ],
  },
  intro: {
    say: "Ahora, tu oferta.",
    body: "Vamos a abrir {title} en {company}, con el mensaje que SOJI escribió para ti. Léelo, ajústalo y postúlate.",
    bodyNoJob: "Vamos a abrir tus ofertas, ya ordenadas para tu CV.",
    cta: "Ver mi oferta",
    ctaNoJob: "Ver mis ofertas",
  },
  ready: {
    title: "Tu mensaje está listo. Con Pro hay más.",
    limits: "En el plan gratis ves {week} ofertas por semana y tienes {credits} créditos IA al mes (1 mensaje = 1 crédito).",
    limitsNoWeek: "Este mensaje fue un regalo. En el plan gratis tienes {credits} créditos IA al mes (1 mensaje = 1 crédito).",
    pro: "Con Pro: todas las ofertas y tu % de match en cada una, sin límite, y {pro} créditos IA al mes.",
    cta: "Ver SOJI Pro",
  },
};

export const CV_FIRST_APP_COPY: Record<AppLocale, CvFirstAppCopy> = { en, pt, es };

/** `{key}` → value (missing keys stay as they are). */
export function fillCfa(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
