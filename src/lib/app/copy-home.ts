import type { AppLocale } from "./copy";

/** Home copy (APP-100). Parity tested in copy.test.ts. Placeholders are honest: no invented numbers. */
type C = {
  hello: string;
  helloNoName: string;
  sub: string;
  rows: { search: string; progress: string };
  kpi: { sojiNew: string; sojiNewCap: string; external: string; externalCap: string; active: string; activeCap: string; interviews: string; interviewsCap: string; earnings: string; earningsCap: string; goalOf: string; profile: string; profileLabel: string; academy: string };
  cards: { forYou: string; forYouSub: string; seeAll: string; calendar: string; reminders: string; addReminder: string; funnel: string; funnelSub: string };
  responses: { sent: string; replied: string; unknown: string; markedNoReply: string; followUps: string };
  reminders: { noReply: string; noReplySub: string; event: string; empty: string; today: string; tomorrow: string; inDays: string; overdue: string; priority: { high: string; medium: string; low: string } };
  cal: { all: string; interviews: string; tests: string; prev: string; next: string; empty: string; interview: string; test: string };
  emptyJobs: string;
  completeProfile: string;
  onboarding: { title: string; body: string; cta: string };
  free: { title: string; body: string; cta: string; check: string; checkBody: string; calc: string; calcBody: string; open: string };
  actions: { add: string; matches: string };
  /** Home "Today" (council 2026-11-18). */
  today: {
    title: string;
    sub: string;
    empty: string;
    week: string;
    mmReady: string;
    mmReadySub: string;
    mmOpen: string;
    hours: string;
    hoursSub: string;
    hoursCta: string;
    profile: string;
    profileSub: string;
    profileCta: string;
    followCta: string;
    eventCta: string;
    nextMM: string;
    nextMMSub: string;
  };
  /** Hoje v2 (APP-521). */
  v2: {
    greeting: { morning: string; afternoon: string; evening: string; noName: { morning: string; afternoon: string; evening: string } };
    state: { things: [string, string]; jobs: [string, string]; forToday: string; forYou: string; and: string; allClear: string };
    stats: { label: string; active: string; replied: [string, string]; saved: [string, string]; interviews: string; next: string; today: string; tomorrow: string; earnings: string; goalOf: string; goalLabel: string; setGoal: string; noneBooked: string; noDate: string; now: string; noEarnings: string };
    todo: { title: string; meta: string; seeAll: string; seeLess: string; empty: string };
    tasks: {
      interview: string; test: string; eventMeta: string; eventNow: string; eventCta: string;
      reminderMeta: string; reminderAllDay: string; reminderOverdue: string; reminderCta: string;
      followup: string; followupMeta: string; followupCta: string;
      prep: string; prepMeta: string; prepMetaMessage: string; prepCta: string;
      hours: string; hoursMeta: [string, string]; hoursCta: string;
      picks: string; picksMeta: string; picksCta: string;
      setup: string; setupMeta: string; setupCta: string;
      profile: string; profileMeta: string; profileCta: string;
      /** APP-523 · free plan. */
      saveJobs: string; saveJobsMeta: string; saveJobsCta: string;
      cvCheck: string; cvCheckMeta: string; cvCheckNone: string; cvCheckCta: string;
    };
    /** APP-523 · free plan: the set-up banner (until onboarding is done) and its state line. */
    setup: { label: string; title: string; cta: string; state: [string, string] };
    /** APP-522: Esta semana, Vagas para ti, Academy. */
    week: { title: string; agenda: string; todayEmpty: string; interview: string; test: string; payment: string; payday: string; picks: string; workEnd: string; label: string; more: [string, string] };
    forYou: {
      title: string; seeAll: string; empty: string; emptyLink: string;
      /** APP-523 · free plan: recent real jobs, value hidden, then the invite (never the Monday delivery promise). */
      emptyFree: string; titleRecent: string; inviteTitle: string; inviteMeta: string; inviteTrial: string; invitePro: string;
    };
    academy: { title: string; meta: string };
  };
};

export const HOME_COPY: Record<AppLocale, C> = {
  en: {
    hello: "Hello, {name}",
    helloNoName: "Hello",
    sub: "{date}",
    rows: { search: "Search", progress: "Progress" },
    kpi: { sojiNew: "New SOJI jobs for you", sojiNewCap: "published in the last 7 days", external: "New external matches", externalCap: "Arrives with your weekly picks", active: "Active applications", activeCap: "{n} saved", interviews: "Interviews and tests", interviewsCap: "now in progress", earnings: "Earnings this month", earningsCap: "Add your income in Finance",
      goalOf: "of {goal} goal", profile: "Profile and Academy", profileLabel: "Profile", academy: "Academy · {done} of {total} modules" },
    cards: { forYou: "Jobs for you", forYouSub: "best fit first", seeAll: "See all", calendar: "Calendar", reminders: "Reminders", addReminder: "Application", funnel: "Applications funnel", funnelSub: "current status" },
    responses: { sent: "Applications sent", replied: "Recorded replies", unknown: "Response unknown", markedNoReply: "Marked as no reply", followUps: "Scheduled follow-ups" },
    reminders: { noReply: "No reply yet · {job}", noReplySub: "Applied on {date}. Follow up or mark it as “no reply”.", event: "{kind} · {job}", empty: "Nothing pending. Good work.", today: "Today", tomorrow: "Tomorrow", inDays: "In {n} days", overdue: "To do", priority: { high: "High", medium: "Medium", low: "Low" } },
    cal: { all: "All", interviews: "Interviews", tests: "Tests", prev: "Previous month", next: "Next month", empty: "Nothing on this day.", interview: "Interview", test: "Test" },
    emptyJobs: "No open role fits your profile right now.",
    completeProfile: "Complete your profile to see jobs that fit you.",
    onboarding: { title: "Finish setting up", body: "Five quick steps: your CV, what you are looking for and where you can work.", cta: "Continue setup" },
    free: { title: "Your search, in one place", body: "SOJI Pro adds a CV and message prepared with AI for the roles you pick, jobs that fit your profile, the application tracker with reminders, and the Academy.", cta: "Start 7 days free", check: "CV check", checkBody: "Free: up to 3 checks a month.", calc: "Freelance calculator", calcBody: "Target rate, compare offers, currency.", open: "Open" },
    actions: { add: "Application", matches: "See jobs" },
    today: { title: "Today", sub: "What to do now, most urgent first", empty: "Nothing to do right now. Your next 10 picks for you arrive on {date}.", week: "This week", mmReady: "Your 10 picks for this week are in", mmReadySub: "{n} roles that fit you · prepare the ones you like", mmOpen: "Open", hours: "Log today's hours", hoursSub: "{n} active work · one line is enough", hoursCta: "Log", profile: "Complete your profile ({p}%)", profileSub: "A fuller profile gives better picks for you", profileCta: "Complete", followCta: "Follow up", eventCta: "Prepare", nextMM: "Next picks for you", nextMMSub: "08:00, Lisbon time" },
    v2: {
      greeting: { morning: "Good morning, {name}", afternoon: "Good afternoon, {name}", evening: "Good evening, {name}", noName: { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening" } },
      state: { things: ["{n} thing", "{n} things"], jobs: ["{n} new job", "{n} new jobs"], forToday: "for today", forYou: "for you", and: "and", allClear: "You're all caught up." },
      stats: { label: "Summary", active: "Active applications", replied: ["{n} with a reply", "{n} with a reply"], saved: ["{n} saved", "{n} saved"], interviews: "Interviews and tests", next: "next: {when}", today: "today, {time}", tomorrow: "tomorrow, {time}", earnings: "Earnings in {month}", goalOf: "{p}% of {goal}", goalLabel: "{p}% of the {goal} goal", setGoal: "Set a goal", noneBooked: "none booked", noDate: "no date set", now: "now", noEarnings: "Log your income" },
      todo: { title: "To do", meta: "most urgent first", seeAll: "See all ({n})", seeLess: "Show fewer", empty: "Nothing to do right now. Your next picks for you arrive on {date}." },
      tasks: {
        interview: "Interview: {job}", test: "Test: {job}", eventMeta: "{company} · today, {time}", eventNow: "{company} · now", eventCta: "Open",
        reminderMeta: "Reminder · {time}", reminderAllDay: "all day", reminderOverdue: "overdue", reminderCta: "Open",
        followup: "Follow-up: {job}", followupMeta: "{company} · applied {n} days ago, no reply", followupCta: "Open",
        prep: "Your preparation for {job} is ready", prepMeta: "CV and message · {company}", prepMetaMessage: "Message · {company}", prepCta: "Open",
        hours: "Log today's hours", hoursMeta: ["{n} active job · one line is enough", "{n} active jobs · one line is enough"], hoursCta: "Log",
        picks: "Your picks for this week are in", picksMeta: "{n} roles that fit you", picksCta: "Open",
        setup: "Finish setting up", setupMeta: "Step {n} of {total} · your goal, your CV, what you look for and where you can work", setupCta: "Continue",
        profile: "Complete your profile ({p}%)", profileMeta: "A fuller profile gives better picks for you", profileCta: "Complete",
        saveJobs: "Save the roles you like", saveJobsMeta: "They go to Applications, so you can follow them", saveJobsCta: "See roles",
        cvCheck: "Run the free CV check", cvCheckMeta: "{left} of 3 left this month", cvCheckNone: "No checks left this month · they renew on the 1st", cvCheckCta: "Check",
      },
      setup: { label: "Account set-up", title: "Set-up: {n} of {total} steps", cta: "Continue", state: ["Let's get your search going. {n} step left.", "Let's get your search going. {n} steps left."] },
      week: { title: "This week", agenda: "Calendar", todayEmpty: "Nothing booked", interview: "Interview · {company}", test: "Test · {company}", payment: "Expected payment · {platform}", payday: "Payday · {platform}", picks: "Jobs for you", workEnd: "Work ends · {title}", label: "Your next days", more: ["+{n} more day with events", "+{n} more days with events"] },
      forYou: { title: "Jobs for you", seeAll: "See all {n}", empty: "Jobs for you arrive on Monday at 08:00.", emptyLink: "See all jobs", emptyFree: "No new roles right now.", titleRecent: "Recent jobs", inviteTitle: "Why they fit you, plus CV and message with AI", inviteMeta: "With Pro you see the fit and prepare the application in minutes.", inviteTrial: "7 days free", invitePro: "See Pro" },
      academy: { title: "Academy", meta: "Module {n} of {total} · {min} min" },
    },
  },
  pt: {
    hello: "Olá, {name}",
    helloNoName: "Olá",
    sub: "{date}",
    rows: { search: "Procura", progress: "Progresso" },
    kpi: { sojiNew: "Vagas SOJI novas para ti", sojiNewCap: "publicadas nos últimos 7 dias", external: "Matches externos novos", externalCap: "Chegam com as vagas da semana para ti", active: "Candidaturas ativas", activeCap: "{n} guardadas", interviews: "Entrevistas e testes", interviewsCap: "em curso", earnings: "Ganhos do mês", earningsCap: "Junta os teus ganhos em Finanças",
      goalOf: "de {goal} de meta", profile: "Perfil e Academy", profileLabel: "Perfil", academy: "Academy · módulo {done} de {total}" },
    cards: { forYou: "Vagas para ti", forYouSub: "mais compatíveis primeiro", seeAll: "Ver tudo", calendar: "Calendário", reminders: "Lembretes", addReminder: "Candidatura", funnel: "Funil de candidaturas", funnelSub: "estado atual" },
    responses: { sent: "Candidaturas enviadas", replied: "Respostas registadas", unknown: "Resposta desconhecida", markedNoReply: "Marcadas sem resposta", followUps: "Acompanhamentos previstos" },
    reminders: { noReply: "Sem resposta · {job}", noReplySub: "Candidatura a {date}. Envia um seguimento ou marca como “sem resposta”.", event: "{kind} · {job}", empty: "Nada pendente. Bom trabalho.", today: "Hoje", tomorrow: "Amanhã", inDays: "Daqui a {n} dias", overdue: "Por fazer", priority: { high: "Alta", medium: "Média", low: "Baixa" } },
    cal: { all: "Todos", interviews: "Entrevistas", tests: "Testes", prev: "Mês anterior", next: "Mês seguinte", empty: "Nada neste dia.", interview: "Entrevista", test: "Teste" },
    emptyJobs: "Nenhuma vaga aberta serve ao teu perfil neste momento.",
    completeProfile: "Completa o perfil para veres as vagas que te servem.",
    onboarding: { title: "Termina a configuração", body: "Cinco passos rápidos: o teu CV, o que procuras e onde podes trabalhar.", cta: "Continuar" },
    free: { title: "A tua procura num só sítio", body: "O SOJI Pro junta CV e mensagem preparados com IA para as vagas que escolhes, as vagas que servem ao teu perfil, o painel de candidaturas com lembretes e a Academy.", cta: "Experimentar 7 dias grátis", check: "CV check", checkBody: "Grátis: até 3 verificações por mês.", calc: "Calculadora de freelance", calcBody: "Tarifa alvo, comparar propostas, moeda.", open: "Abrir" },
    actions: { add: "Candidatura", matches: "Ver vagas" },
    today: { title: "Hoje", sub: "O que fazer agora, o mais urgente primeiro", empty: "Nada para fazer agora. As próximas 10 vagas para ti chegam {date}.", week: "Esta semana", mmReady: "Já chegaram as tuas 10 vagas da semana", mmReadySub: "{n} vagas que servem ao teu perfil · prepara as que gostares", mmOpen: "Abrir", hours: "Regista as horas de hoje", hoursSub: "{n} trabalho(s) ativo(s) · basta uma linha", hoursCta: "Registar", profile: "Completa o perfil ({p}%)", profileSub: "Um perfil mais completo dá melhores vagas para ti", profileCta: "Completar", followCta: "Fazer seguimento", eventCta: "Preparar", nextMM: "Próximas vagas para ti", nextMMSub: "08:00, hora de Lisboa" },
    v2: {
      greeting: { morning: "Bom dia, {name}", afternoon: "Boa tarde, {name}", evening: "Boa noite, {name}", noName: { morning: "Bom dia", afternoon: "Boa tarde", evening: "Boa noite" } },
      state: { things: ["{n} coisa", "{n} coisas"], jobs: ["{n} vaga nova", "{n} vagas novas"], forToday: "para hoje", forYou: "para ti", and: "e", allClear: "Está tudo em dia." },
      stats: { label: "Resumo", active: "Candidaturas ativas", replied: ["{n} com resposta", "{n} com resposta"], saved: ["{n} guardada", "{n} guardadas"], interviews: "Entrevistas e testes", next: "próxima: {when}", today: "hoje, {time}", tomorrow: "amanhã, {time}", earnings: "Ganhos de {month}", goalOf: "{p} % de {goal}", goalLabel: "{p} % da meta de {goal}", setGoal: "Definir meta", noneBooked: "nenhuma marcada", noDate: "sem data marcada", now: "agora", noEarnings: "Regista os teus ganhos" },
      todo: { title: "Para fazer", meta: "por ordem de urgência", seeAll: "Ver todas ({n})", seeLess: "Ver menos", empty: "Nada para fazer agora. As próximas vagas para ti chegam {date}." },
      tasks: {
        interview: "Entrevista: {job}", test: "Teste: {job}", eventMeta: "{company} · hoje, {time}", eventNow: "{company} · agora", eventCta: "Abrir",
        reminderMeta: "Lembrete · {time}", reminderAllDay: "o dia todo", reminderOverdue: "em atraso", reminderCta: "Abrir",
        followup: "Seguimento: {job}", followupMeta: "{company} · candidatura há {n} dias sem resposta", followupCta: "Abrir",
        prep: "A preparação para {job} está pronta", prepMeta: "CV e mensagem · {company}", prepMetaMessage: "Mensagem · {company}", prepCta: "Abrir",
        hours: "Regista as horas de hoje", hoursMeta: ["{n} trabalho ativo · basta uma linha", "{n} trabalhos ativos · basta uma linha"], hoursCta: "Registar",
        picks: "Já chegaram as tuas vagas da semana", picksMeta: "{n} vagas que servem ao teu perfil", picksCta: "Abrir",
        setup: "Termina a configuração", setupMeta: "Passo {n} de {total} · o teu objetivo, o CV, o que procuras e onde podes trabalhar", setupCta: "Continuar",
        profile: "Completa o perfil ({p} %)", profileMeta: "Um perfil mais completo dá melhores vagas para ti", profileCta: "Completar",
        saveJobs: "Guarda as vagas que te interessam", saveJobsMeta: "Ficam em Candidaturas, para as acompanhares", saveJobsCta: "Ver vagas",
        cvCheck: "Faz o CV check grátis", cvCheckMeta: "{left} de 3 este mês", cvCheckNone: "Já usaste as 3 deste mês · renovam no dia 1", cvCheckCta: "Verificar",
      },
      setup: { label: "Configuração da conta", title: "Configuração: {n} de {total} passos", cta: "Continuar", state: ["Vamos pôr a tua procura a andar. Falta {n} passo.", "Vamos pôr a tua procura a andar. Faltam {n} passos."] },
      week: { title: "Esta semana", agenda: "Calendário", todayEmpty: "Nada marcado", interview: "Entrevista · {company}", test: "Teste · {company}", payment: "Pagamento previsto · {platform}", payday: "Dia de pagamento · {platform}", picks: "Vagas para ti", workEnd: "Fim do trabalho · {title}", label: "Os teus próximos dias", more: ["+{n} dia com eventos", "+{n} dias com eventos"] },
      forYou: { title: "Vagas para ti", seeAll: "Ver as {n}", empty: "As vagas para ti chegam segunda às 08:00.", emptyLink: "Ver todas as vagas", emptyFree: "Não há vagas novas agora.", titleRecent: "Vagas recentes", inviteTitle: "Porque te servem, e CV + mensagem com IA", inviteMeta: "No Pro vês a compatibilidade e preparas a candidatura em minutos.", inviteTrial: "7 dias grátis", invitePro: "Ver o Pro" },
      academy: { title: "Academy", meta: "Módulo {n} de {total} · {min} min" },
    },
  },
  es: {
    hello: "Hola, {name}",
    helloNoName: "Hola",
    sub: "{date}",
    rows: { search: "Búsqueda", progress: "Progreso" },
    kpi: { sojiNew: "Ofertas SOJI nuevas para ti", sojiNewCap: "publicadas en los últimos 7 días", external: "Matches externos nuevos", externalCap: "Llegan con tus ofertas de la semana", active: "Candidaturas activas", activeCap: "{n} guardadas", interviews: "Entrevistas y pruebas", interviewsCap: "en curso", earnings: "Ingresos del mes", earningsCap: "Añade tus ingresos en Finanzas",
      goalOf: "de {goal} de meta", profile: "Perfil y Academy", profileLabel: "Perfil", academy: "Academy · módulo {done} de {total}" },
    cards: { forYou: "Ofertas para ti", forYouSub: "las que más encajan primero", seeAll: "Ver todo", calendar: "Calendario", reminders: "Recordatorios", addReminder: "Candidatura", funnel: "Embudo de candidaturas", funnelSub: "estado actual" },
    responses: { sent: "Candidaturas enviadas", replied: "Respuestas registradas", unknown: "Respuesta desconocida", markedNoReply: "Marcadas sin respuesta", followUps: "Seguimientos previstos" },
    reminders: { noReply: "Sin respuesta · {job}", noReplySub: "Enviada el {date}. Haz un seguimiento o márcala como “sin respuesta”.", event: "{kind} · {job}", empty: "Nada pendiente. Buen trabajo.", today: "Hoy", tomorrow: "Mañana", inDays: "En {n} días", overdue: "Pendiente", priority: { high: "Alta", medium: "Media", low: "Baja" } },
    cal: { all: "Todos", interviews: "Entrevistas", tests: "Pruebas", prev: "Mes anterior", next: "Mes siguiente", empty: "Nada este día.", interview: "Entrevista", test: "Prueba" },
    emptyJobs: "Ninguna oferta abierta encaja con tu perfil ahora.",
    completeProfile: "Completa tu perfil para ver las ofertas que encajan contigo.",
    onboarding: { title: "Termina la configuración", body: "Cinco pasos rápidos: tu CV, qué buscas y dónde puedes trabajar.", cta: "Continuar" },
    free: { title: "Tu búsqueda en un solo sitio", body: "SOJI Pro añade CV y mensaje preparados con IA para las ofertas que eliges, las ofertas que encajan con tu perfil, el panel de candidaturas con recordatorios y la Academy.", cta: "Probar 7 días gratis", check: "CV check", checkBody: "Gratis: hasta 3 revisiones al mes.", calc: "Calculadora freelance", calcBody: "Tarifa objetivo, comparar ofertas, moneda.", open: "Abrir" },
    actions: { add: "Candidatura", matches: "Ver ofertas" },
    today: { title: "Hoy", sub: "Qué hacer ahora, lo más urgente primero", empty: "Nada que hacer ahora. Tus próximas 10 ofertas para ti llegan el {date}.", week: "Esta semana", mmReady: "Ya llegaron tus 10 ofertas de la semana", mmReadySub: "{n} ofertas que encajan contigo · prepara las que te gusten", mmOpen: "Abrir", hours: "Registra las horas de hoy", hoursSub: "{n} trabajo(s) activo(s) · basta una línea", hoursCta: "Registrar", profile: "Completa tu perfil ({p}%)", profileSub: "Un perfil más completo da mejores ofertas para ti", profileCta: "Completar", followCta: "Hacer seguimiento", eventCta: "Preparar", nextMM: "Próximas ofertas para ti", nextMMSub: "08:00, hora de Lisboa" },
    v2: {
      greeting: { morning: "Buenos días, {name}", afternoon: "Buenas tardes, {name}", evening: "Buenas noches, {name}", noName: { morning: "Buenos días", afternoon: "Buenas tardes", evening: "Buenas noches" } },
      state: { things: ["{n} cosa", "{n} cosas"], jobs: ["{n} oferta nueva", "{n} ofertas nuevas"], forToday: "para hoy", forYou: "para ti", and: "y", allClear: "Lo tienes todo al día." },
      stats: { label: "Resumen", active: "Candidaturas activas", replied: ["{n} con respuesta", "{n} con respuesta"], saved: ["{n} guardada", "{n} guardadas"], interviews: "Entrevistas y pruebas", next: "próxima: {when}", today: "hoy, {time}", tomorrow: "mañana, {time}", earnings: "Ingresos de {month}", goalOf: "{p} % de {goal}", goalLabel: "{p} % de la meta de {goal}", setGoal: "Definir meta", noneBooked: "ninguna programada", noDate: "sin fecha", now: "ahora", noEarnings: "Registra tus ingresos" },
      todo: { title: "Por hacer", meta: "por orden de urgencia", seeAll: "Ver todas ({n})", seeLess: "Ver menos", empty: "Nada que hacer ahora. Tus próximas ofertas para ti llegan el {date}." },
      tasks: {
        interview: "Entrevista: {job}", test: "Prueba: {job}", eventMeta: "{company} · hoy, {time}", eventNow: "{company} · ahora", eventCta: "Abrir",
        reminderMeta: "Recordatorio · {time}", reminderAllDay: "todo el día", reminderOverdue: "atrasado", reminderCta: "Abrir",
        followup: "Seguimiento: {job}", followupMeta: "{company} · candidatura hace {n} días sin respuesta", followupCta: "Abrir",
        prep: "La preparación para {job} está lista", prepMeta: "CV y mensaje · {company}", prepMetaMessage: "Mensaje · {company}", prepCta: "Abrir",
        hours: "Registra las horas de hoy", hoursMeta: ["{n} trabajo activo · basta una línea", "{n} trabajos activos · basta una línea"], hoursCta: "Registrar",
        picks: "Ya llegaron tus ofertas de la semana", picksMeta: "{n} ofertas que encajan contigo", picksCta: "Abrir",
        setup: "Termina la configuración", setupMeta: "Paso {n} de {total} · tu objetivo, tu CV, qué buscas y dónde puedes trabajar", setupCta: "Continuar",
        profile: "Completa tu perfil ({p} %)", profileMeta: "Un perfil más completo da mejores ofertas para ti", profileCta: "Completar",
        saveJobs: "Guarda las ofertas que te interesen", saveJobsMeta: "Quedan en Candidaturas, para seguirlas", saveJobsCta: "Ver ofertas",
        cvCheck: "Haz el CV check gratis", cvCheckMeta: "{left} de 3 este mes", cvCheckNone: "Ya usaste las 3 de este mes · se renuevan el día 1", cvCheckCta: "Revisar",
      },
      setup: { label: "Configuración de la cuenta", title: "Configuración: {n} de {total} pasos", cta: "Continuar", state: ["Pongamos en marcha tu búsqueda. Falta {n} paso.", "Pongamos en marcha tu búsqueda. Faltan {n} pasos."] },
      week: { title: "Esta semana", agenda: "Calendario", todayEmpty: "Nada programado", interview: "Entrevista · {company}", test: "Prueba · {company}", payment: "Pago previsto · {platform}", payday: "Día de pago · {platform}", picks: "Ofertas para ti", workEnd: "Fin del trabajo · {title}", label: "Tus próximos días", more: ["+{n} día con eventos", "+{n} días con eventos"] },
      forYou: { title: "Ofertas para ti", seeAll: "Ver las {n}", empty: "Las ofertas para ti llegan el lunes a las 08:00.", emptyLink: "Ver todas las ofertas", emptyFree: "No hay ofertas nuevas ahora.", titleRecent: "Vacantes recientes", inviteTitle: "Por qué te encajan, y CV + mensaje con IA", inviteMeta: "Con Pro ves el encaje y preparas la candidatura en minutos.", inviteTrial: "7 días gratis", invitePro: "Ver Pro" },
      academy: { title: "Academy", meta: "Módulo {n} de {total} · {min} min" },
    },
  },
};
