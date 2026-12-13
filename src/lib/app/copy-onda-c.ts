import type { AppLocale } from "./copy";
import type { ActStep } from "./onda-c";

/**
 * Onda C texts (activation + trust), App locales. Prices are filled by the caller ({price}); dates are already formatted.
 * Rule: only real numbers; when a count is 0 its line is left out, never "0 jobs".
 */
type Mail = { subject: string; heading: string; body: string; cta: string };
type Copy = {
  wizard: { title: string; body: string; cta: string };
  today: { title: string; meta: string; seeAll: string };
  act: Record<ActStep, Mail>;
  followup: { subject: string; heading: string; intro: string; item: string; draftTitle: string; draft: string; cta: string };
  checkout: Mail;
  renew: Mail;
  value: { intro: string; views: string; applied: string; preps: string };
  sign: { name: string; reply: string };
  pause: {
    title: string; body: string; months: [string, string, string]; cta: string; done: string; paused: string; resume: string; resumeDone: string;
    error: string; orCancel: string;
    /** The plan card while paused (instead of "your trial ended" / read-only). */
    chip: string; cardTitle: string; cardBody: string;
  };
  prefs: { tips: string; tipsHint: string };
  /** Help / support: signed by Pedro, with the response time (poll 13/12). */
  support: { intro: string; team: string; waitingTeam: string; waitingYou: string };
};

const en: Copy = {
  wizard: {
    title: "Start with the best one",
    body: "We tailor your CV and write the message for this job. You check it and send it.",
    cta: "Prepare this one now",
  },
  today: { title: "Your 3 jobs today", meta: "Roles you can apply to, picked from your matches. New ones every day.", seeAll: "See all" },
  act: {
    cv: { subject: "Add your CV and see your matches", heading: "One step to your matches", body: "Add your CV (or paste the text). SOJI reads it and shows the open roles you can apply to, with how well each one fits.", cta: "Add my CV" },
    prep: { subject: "Your first application, ready in 2 minutes", heading: "Let SOJI prepare one for you", body: "Pick one of your matches. SOJI tailors your CV and writes the message for that job. You read it, change what you want and send it yourself.", cta: "Prepare my first application" },
    alerts: { subject: "Get your new matches by e-mail", heading: "New roles find you", body: "Turn on job alerts and we e-mail you the new roles that fit you. Weekly on the free plan, daily on SOJI Pro. You can turn them off in one click.", cta: "Turn on alerts" },
    apply: { subject: "Your matches are waiting", heading: "Apply to one this week", body: "You already have your CV and your matches in SOJI. Open one, apply on the company's site and mark it as applied: SOJI reminds you when to follow up.", cta: "See my matches" },
  },
  followup: {
    subject: "Time to follow up on your applications",
    heading: "A short follow-up helps",
    intro: "You applied to these a week or more ago and no answer is recorded yet. A polite follow-up now is normal and often gets a reply.",
    item: "{title} · {company} (applied {days} days ago)",
    draftTitle: "A message you can copy",
    draft: "Hello,\n\nI applied for the {title} role on {date} and wanted to confirm my application arrived. I am still very interested and available to talk whenever suits you.\n\nThank you,\n{name}",
    cta: "Open my applications",
  },
  checkout: {
    subject: "Your SOJI Pro checkout is still open",
    heading: "You were almost there",
    body: "Your payment did not go through, so nothing was charged. If something went wrong or you have a question, just reply to this e-mail and I will help.\n\nSOJI Pro is {price} a month, you cancel whenever you want and you have 14 days to ask for a refund.",
    cta: "Back to the plans",
  },
  renew: {
    subject: "SOJI Pro renews on {date}",
    heading: "Your plan renews in 3 days",
    body: "On {date} we charge {price} for another period of SOJI Pro. You don't need to do anything.\n\nIf you want to stop, pause for 1–3 months or change plan, you do it in Plan. Questions? Reply to this e-mail.",
    cta: "Manage my plan",
  },
  value: { intro: "What you did with SOJI Pro so far:", views: "{n} jobs opened", applied: "{n} applications", preps: "{n} applications prepared by SOJI" },
  sign: { name: "Pedro, SOJI founder", reply: "I reply within 24 working hours." },
  pause: {
    title: "Pause instead of cancelling",
    body: "No charges while paused. Your data stays and SOJI Pro comes back by itself at the same price.",
    months: ["1 month", "2 months", "3 months"],
    cta: "Pause",
    done: "Paused until {date}.",
    paused: "Paused until {date}. No charges until then.",
    resume: "Resume now",
    resumeDone: "SOJI Pro is back on.",
    error: "Could not change the pause. Try again or reply to any SOJI e-mail.",
    orCancel: "Or cancel",
    chip: "Paused",
    cardTitle: "SOJI Pro is paused",
    cardBody: "Your data stays, read-only. It comes back by itself on {date}, at the same price.",
  },
  prefs: { tips: "Tips to get started and follow-up reminders", tipsHint: "A few e-mails in your first week and when an application needs a follow-up." },
  support: { intro: "Start a request or continue a conversation. I read and answer every one myself, within 24 working hours. — Pedro, SOJI founder", team: "Pedro (SOJI founder)", waitingTeam: "Pedro will reply here within 24 working hours. You can add more information.", waitingYou: "Pedro is waiting for your reply." },
};

const pt: Copy = {
  wizard: {
    title: "Começa pela melhor",
    body: "A SOJI adapta o teu CV e escreve a mensagem para esta vaga. Tu revês e envias.",
    cta: "Preparar esta agora",
  },
  today: { title: "As tuas 3 vagas de hoje", meta: "Vagas a que podes concorrer, escolhidas dos teus matches. Mudam todos os dias.", seeAll: "Ver todas" },
  act: {
    cv: { subject: "Junta o teu CV e vê os teus matches", heading: "Falta um passo para veres os teus matches", body: "Junta o teu CV (ou cola o texto). A SOJI lê-o e mostra as vagas abertas a que podes concorrer, com o quanto cada uma encaixa em ti.", cta: "Juntar o meu CV" },
    prep: { subject: "A tua primeira candidatura, pronta em 2 minutos", heading: "Deixa a SOJI preparar uma por ti", body: "Escolhe um dos teus matches. A SOJI adapta o teu CV e escreve a mensagem para essa vaga. Tu lês, mudas o que quiseres e envias.", cta: "Preparar a minha primeira candidatura" },
    alerts: { subject: "Recebe os teus novos matches por e-mail", heading: "As vagas novas vêm ter contigo", body: "Liga os alertas e enviamos-te as vagas novas que encaixam em ti. Semanal no plano grátis, diário no SOJI Pro. Desligas com um clique.", cta: "Ligar alertas" },
    apply: { subject: "Os teus matches estão à espera", heading: "Candidata-te a uma esta semana", body: "Já tens o CV e os matches na SOJI. Abre um, candidata-te no site da empresa e marca como enviada: a SOJI lembra-te quando fazer follow-up.", cta: "Ver os meus matches" },
  },
  followup: {
    subject: "Está na altura do follow-up das tuas candidaturas",
    heading: "Um follow-up curto ajuda",
    intro: "Candidataste-te a estas há uma semana ou mais e ainda não há resposta registada. Um follow-up educado agora é normal e muitas vezes traz resposta.",
    item: "{title} · {company} (candidataste-te há {days} dias)",
    draftTitle: "Uma mensagem que podes copiar",
    draft: "Olá,\n\nCandidatei-me à vaga de {title} a {date} e queria confirmar que a candidatura chegou. Continuo muito interessado/a e disponível para conversar quando for melhor para vocês.\n\nObrigado/a,\n{name}",
    cta: "Abrir as minhas candidaturas",
  },
  checkout: {
    subject: "O teu pagamento do SOJI Pro ficou a meio",
    heading: "Estiveste quase",
    body: "O pagamento não foi concluído, por isso não foi cobrado nada. Se alguma coisa correu mal ou tens uma dúvida, responde a este e-mail e eu ajudo.\n\nO SOJI Pro custa {price} por mês, cancelas quando quiseres e tens 14 dias para pedir reembolso.",
    cta: "Voltar aos planos",
  },
  renew: {
    subject: "O SOJI Pro renova a {date}",
    heading: "O teu plano renova daqui a 3 dias",
    body: "A {date} cobramos {price} por mais um período de SOJI Pro. Não precisas de fazer nada.\n\nSe quiseres parar, pausar 1 a 3 meses ou mudar de plano, fazes isso em Plano. Dúvidas? Responde a este e-mail.",
    cta: "Gerir o meu plano",
  },
  value: { intro: "O que já fizeste com o SOJI Pro:", views: "{n} vagas abertas", applied: "{n} candidaturas", preps: "{n} candidaturas preparadas pela SOJI" },
  sign: { name: "Pedro, fundador da SOJI", reply: "Respondo em até 24 horas úteis." },
  pause: {
    title: "Pausar em vez de cancelar",
    body: "Sem cobranças durante a pausa. Os teus dados ficam e o SOJI Pro volta sozinho, ao mesmo preço.",
    months: ["1 mês", "2 meses", "3 meses"],
    cta: "Pausar",
    done: "Pausado até {date}.",
    paused: "Pausado até {date}. Sem cobranças até lá.",
    resume: "Retomar já",
    resumeDone: "O SOJI Pro voltou.",
    error: "Não foi possível mudar a pausa. Tenta outra vez ou responde a qualquer e-mail da SOJI.",
    orCancel: "Ou cancelar",
    chip: "Em pausa",
    cardTitle: "O SOJI Pro está em pausa",
    cardBody: "Os teus dados ficam, só para leitura. Volta sozinho a {date}, ao mesmo preço.",
  },
  prefs: { tips: "Dicas para começar e lembretes de follow-up", tipsHint: "Alguns e-mails na primeira semana e quando uma candidatura precisa de follow-up." },
  support: { intro: "Abre um pedido ou continua uma conversa. Sou eu que leio e respondo a cada um, em até 24 horas úteis. — Pedro, fundador da SOJI", team: "Pedro (fundador da SOJI)", waitingTeam: "O Pedro responde aqui em até 24 horas úteis. Podes acrescentar informação.", waitingYou: "O Pedro aguarda a tua resposta." },
};

const es: Copy = {
  wizard: {
    title: "Empieza por la mejor",
    body: "SOJI adapta tu CV y escribe el mensaje para esta oferta. Tú lo revisas y lo envías.",
    cta: "Preparar esta ahora",
  },
  today: { title: "Tus 3 ofertas de hoy", meta: "Ofertas a las que puedes postular, elegidas de tus matches. Cambian cada día.", seeAll: "Ver todas" },
  act: {
    cv: { subject: "Añade tu CV y mira tus matches", heading: "Te falta un paso para ver tus matches", body: "Añade tu CV (o pega el texto). SOJI lo lee y te muestra las ofertas abiertas a las que puedes postular, con cuánto encaja cada una contigo.", cta: "Añadir mi CV" },
    prep: { subject: "Tu primera candidatura, lista en 2 minutos", heading: "Deja que SOJI te prepare una", body: "Elige uno de tus matches. SOJI adapta tu CV y escribe el mensaje para esa oferta. Tú lo lees, cambias lo que quieras y lo envías.", cta: "Preparar mi primera candidatura" },
    alerts: { subject: "Recibe tus nuevos matches por e-mail", heading: "Las ofertas nuevas te encuentran", body: "Activa las alertas y te enviamos las ofertas nuevas que encajan contigo. Semanal en el plan gratis, diario en SOJI Pro. Las desactivas con un clic.", cta: "Activar alertas" },
    apply: { subject: "Tus matches te esperan", heading: "Postula a una esta semana", body: "Ya tienes tu CV y tus matches en SOJI. Abre uno, postula en la web de la empresa y márcala como enviada: SOJI te recuerda cuándo hacer seguimiento.", cta: "Ver mis matches" },
  },
  followup: {
    subject: "Es momento de hacer seguimiento de tus candidaturas",
    heading: "Un seguimiento corto ayuda",
    intro: "Postulaste a estas hace una semana o más y aún no hay respuesta registrada. Un seguimiento educado ahora es normal y a menudo trae respuesta.",
    item: "{title} · {company} (postulaste hace {days} días)",
    draftTitle: "Un mensaje que puedes copiar",
    draft: "Hola,\n\nPostulé a la oferta de {title} el {date} y quería confirmar que mi candidatura llegó. Sigo muy interesado/a y disponible para hablar cuando os venga bien.\n\nGracias,\n{name}",
    cta: "Abrir mis candidaturas",
  },
  checkout: {
    subject: "Tu pago de SOJI Pro quedó a medias",
    heading: "Estuviste cerca",
    body: "El pago no se completó, así que no se cobró nada. Si algo salió mal o tienes una duda, responde a este e-mail y te ayudo.\n\nSOJI Pro cuesta {price} al mes, cancelas cuando quieras y tienes 14 días para pedir el reembolso.",
    cta: "Volver a los planes",
  },
  renew: {
    subject: "SOJI Pro se renueva el {date}",
    heading: "Tu plan se renueva en 3 días",
    body: "El {date} cobramos {price} por otro periodo de SOJI Pro. No tienes que hacer nada.\n\nSi quieres parar, pausar 1 a 3 meses o cambiar de plan, lo haces en Plan. ¿Dudas? Responde a este e-mail.",
    cta: "Gestionar mi plan",
  },
  value: { intro: "Lo que ya hiciste con SOJI Pro:", views: "{n} ofertas abiertas", applied: "{n} candidaturas", preps: "{n} candidaturas preparadas por SOJI" },
  sign: { name: "Pedro, fundador de SOJI", reply: "Respondo en 24 horas laborables como máximo." },
  pause: {
    title: "Pausar en vez de cancelar",
    body: "Sin cobros durante la pausa. Tus datos se quedan y SOJI Pro vuelve solo, al mismo precio.",
    months: ["1 mes", "2 meses", "3 meses"],
    cta: "Pausar",
    done: "Pausado hasta el {date}.",
    paused: "Pausado hasta el {date}. Sin cobros hasta entonces.",
    resume: "Reanudar ya",
    resumeDone: "SOJI Pro ha vuelto.",
    error: "No se pudo cambiar la pausa. Inténtalo de nuevo o responde a cualquier e-mail de SOJI.",
    orCancel: "O cancelar",
    chip: "En pausa",
    cardTitle: "SOJI Pro está en pausa",
    cardBody: "Tus datos se quedan, solo lectura. Vuelve solo el {date}, al mismo precio.",
  },
  prefs: { tips: "Consejos para empezar y recordatorios de seguimiento", tipsHint: "Algunos e-mails en tu primera semana y cuando una candidatura necesita seguimiento." },
  support: { intro: "Abre una solicitud o continúa una conversación. Yo mismo leo y respondo cada una, en 24 horas laborables como máximo. — Pedro, fundador de SOJI", team: "Pedro (fundador de SOJI)", waitingTeam: "Pedro responderá aquí en 24 horas laborables como máximo. Puedes añadir información.", waitingYou: "Pedro espera tu respuesta." },
};

export const ONDA_C_COPY: Record<AppLocale, Copy> = { en, pt, es };
export type OndaCCopy = Copy;
export const fillC = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
