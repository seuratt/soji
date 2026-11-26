import type { AppLocale } from "./copy";

/** Quick capture "Registar" (APP-513). Parity tested in copy.test.ts. */
type C = {
  title: string;
  shortcut: string;
  typeLabel: string;
  types: { ganho: string; horas: string; candidatura: string; lembrete: string };
  save: string;
  locked: { proTitle: string; proBody: string; readOnlyBody: string; limitTitle: string; limitBody: string; cta: string };
  ganho: { platform: string; platformPlaceholder: string; amount: string; currency: string; date: string; work: string; noWork: string; status: string; paid: string; pending: string; saved: string };
  horas: { target: string; targetPlaceholder: string; worksGroup: string; platformsGroup: string; hours: string; hoursHint: string; date: string; saved: string };
  candidatura: { job: string; jobPlaceholder: string; sojiGroup: string; techGroup: string; searching: string; notFound: string; company: string; status: string; saved_: string; applied: string; room: string; saved: string };
  lembrete: { what: string; whatPlaceholder: string; date: string; time: string; quick: string; tomorrow: string; monday: string; week: string; saved: string };
  errors: { required: string; amount: string; hours: string; dateFuture: string; dateFuturePaid: string; dateTooFar: string; dateOld: string; datePast: string; signedOut: string; forbidden: string; invalid: string; freeLimit: string; notFound: string; rateLimited: string; generic: string; retry: string };
};

export const CAPTURE_COPY: Record<AppLocale, C> = {
  en: {
    title: "Log",
    shortcut: "shortcut N",
    typeLabel: "What to log",
    types: { ganho: "Earning", horas: "Hours", candidatura: "Application", lembrete: "Reminder" },
    save: "Save",
    locked: {
      proTitle: "Part of SOJI Pro",
      proBody: "Earnings, hours and reminders are logged with SOJI Pro. Try it free for 7 days.",
      readOnlyBody: "Your plan has ended: your data is still here, but you can't log new items until you renew.",
      limitTitle: "15 active applications",
      limitBody: "The free plan tracks up to 15 active applications. Close one or move to SOJI Pro to add more.",
      cta: "See plans",
    },
    ganho: { platform: "Platform", platformPlaceholder: "E.g. Mercor", amount: "Amount", currency: "Currency", date: "Date", work: "Work", noWork: "No specific work", status: "Status", paid: "Paid", pending: "Pending", saved: "Earning logged" },
    horas: { target: "Work or platform", targetPlaceholder: "E.g. AI Rater · Outlier", worksGroup: "Active work", platformsGroup: "Platforms", hours: "Hours", hoursHint: "3.5, 3:30 or 45 min", date: "Date", saved: "{hours} logged on {target}" },
    candidatura: { job: "Job", jobPlaceholder: "Search SOJI jobs or type the title", sojiGroup: "SOJI jobs", techGroup: "Tech & Startups", searching: "Searching…", notFound: "Not on SOJI: it will be saved with the title you typed.", company: "Company", status: "Status", saved_: "Saved", applied: "Applied", room: "{used} of {limit} active applications", saved: "Application added" },
    lembrete: { what: "What", whatPlaceholder: "E.g. follow up with Mercor", date: "Day", time: "Time", quick: "Quick picks", tomorrow: "Tomorrow 09:00", monday: "Monday", week: "In 7 days", saved: "Reminder created" },
    errors: {
      required: "Fill in this field.",
      amount: "Type an amount above 0.",
      hours: "Type the hours as 3.5, 3:30 or 45 min.",
      dateFuture: "Pick today or an earlier day.",
      dateFuturePaid: "A paid earning is today or earlier. Not paid yet? Choose Pending.",
      dateTooFar: "A pending payment can be at most a year ahead.",
      dateOld: "Pick a day in the last 10 years.",
      datePast: "Pick today or a later day.",
      signedOut: "Your session ended. Sign in again.",
      forbidden: "Your plan doesn't include this.",
      invalid: "Check the fields and try again.",
      freeLimit: "You've reached 15 active applications on the free plan.",
      notFound: "That job is no longer open.",
      rateLimited: "Too many tries. Wait a moment.",
      generic: "Couldn't save. Your text is kept.",
      retry: "Try again",
    },
  },
  pt: {
    title: "Registar",
    shortcut: "atalho N",
    typeLabel: "O que registar",
    types: { ganho: "Ganho", horas: "Horas", candidatura: "Candidatura", lembrete: "Lembrete" },
    save: "Guardar",
    locked: {
      proTitle: "Faz parte do SOJI Pro",
      proBody: "Ganhos, horas e lembretes registam-se com o SOJI Pro. Experimenta 7 dias grátis.",
      readOnlyBody: "O teu plano terminou: os dados continuam aqui, mas só podes registar coisas novas quando renovares.",
      limitTitle: "15 candidaturas ativas",
      limitBody: "O plano Grátis acompanha até 15 candidaturas ativas. Fecha uma ou passa ao SOJI Pro para juntar mais.",
      cta: "Ver planos",
    },
    ganho: { platform: "Plataforma", platformPlaceholder: "Ex.: Mercor", amount: "Valor", currency: "Moeda", date: "Data", work: "Trabalho", noWork: "Sem trabalho específico", status: "Estado", paid: "Pago", pending: "Pendente", saved: "Ganho registado" },
    horas: { target: "Trabalho ou plataforma", targetPlaceholder: "Ex.: AI Rater · Outlier", worksGroup: "Trabalhos ativos", platformsGroup: "Plataformas", hours: "Horas", hoursHint: "3,5, 3:30 ou 45 min", date: "Data", saved: "{hours} registadas em {target}" },
    candidatura: { job: "Vaga", jobPlaceholder: "Procura nas vagas SOJI ou escreve o título", sojiGroup: "Vagas SOJI", techGroup: "Tech & Startups", searching: "A procurar…", notFound: "Não está na SOJI: fica guardada com o título que escreveste.", company: "Empresa", status: "Estado", saved_: "Guardada", applied: "Candidatei-me", room: "{used} de {limit} candidaturas ativas", saved: "Candidatura adicionada" },
    lembrete: { what: "O quê", whatPlaceholder: "Ex.: fazer seguimento com a Mercor", date: "Dia", time: "Hora", quick: "Atalhos", tomorrow: "Amanhã 09:00", monday: "Segunda", week: "Daqui a 7 dias", saved: "Lembrete criado" },
    errors: {
      required: "Preenche este campo.",
      amount: "Escreve um valor maior do que 0.",
      hours: "Escreve as horas como 3,5, 3:30 ou 45 min.",
      dateFuture: "Escolhe hoje ou um dia anterior.",
      dateFuturePaid: "Um ganho pago é de hoje ou antes. Ainda não recebeste? Escolhe Pendente.",
      dateTooFar: "Um pagamento pendente pode ser no máximo daqui a um ano.",
      dateOld: "Escolhe um dia dos últimos 10 anos.",
      datePast: "Escolhe hoje ou um dia a seguir.",
      signedOut: "A tua sessão terminou. Entra outra vez.",
      forbidden: "O teu plano não inclui isto.",
      invalid: "Verifica os campos e tenta outra vez.",
      freeLimit: "Chegaste às 15 candidaturas ativas do plano Grátis.",
      notFound: "Essa vaga já não está aberta.",
      rateLimited: "Demasiadas tentativas. Espera um pouco.",
      generic: "Não foi possível guardar. O que escreveste continua aqui.",
      retry: "Tentar outra vez",
    },
  },
  es: {
    title: "Registrar",
    shortcut: "atajo N",
    typeLabel: "Qué registrar",
    types: { ganho: "Ingreso", horas: "Horas", candidatura: "Candidatura", lembrete: "Recordatorio" },
    save: "Guardar",
    locked: {
      proTitle: "Forma parte de SOJI Pro",
      proBody: "Ingresos, horas y recordatorios se registran con SOJI Pro. Pruébalo gratis 7 días.",
      readOnlyBody: "Tu plan ha terminado: tus datos siguen aquí, pero solo podrás registrar cosas nuevas cuando renueves.",
      limitTitle: "15 candidaturas activas",
      limitBody: "El plan Gratis sigue hasta 15 candidaturas activas. Cierra una o pasa a SOJI Pro para añadir más.",
      cta: "Ver planes",
    },
    ganho: { platform: "Plataforma", platformPlaceholder: "Ej.: Mercor", amount: "Importe", currency: "Moneda", date: "Fecha", work: "Trabajo", noWork: "Sin trabajo concreto", status: "Estado", paid: "Pagado", pending: "Pendiente", saved: "Ingreso registrado" },
    horas: { target: "Trabajo o plataforma", targetPlaceholder: "Ej.: AI Rater · Outlier", worksGroup: "Trabajos activos", platformsGroup: "Plataformas", hours: "Horas", hoursHint: "3,5, 3:30 o 45 min", date: "Fecha", saved: "{hours} registradas en {target}" },
    candidatura: { job: "Oferta", jobPlaceholder: "Busca en las ofertas SOJI o escribe el título", sojiGroup: "Ofertas SOJI", techGroup: "Tech & Startups", searching: "Buscando…", notFound: "No está en SOJI: se guardará con el título que escribiste.", company: "Empresa", status: "Estado", saved_: "Guardada", applied: "Me postulé", room: "{used} de {limit} candidaturas activas", saved: "Candidatura añadida" },
    lembrete: { what: "Qué", whatPlaceholder: "Ej.: hacer seguimiento con Mercor", date: "Día", time: "Hora", quick: "Atajos", tomorrow: "Mañana 09:00", monday: "Lunes", week: "En 7 días", saved: "Recordatorio creado" },
    errors: {
      required: "Rellena este campo.",
      amount: "Escribe un importe mayor que 0.",
      hours: "Escribe las horas como 3,5, 3:30 o 45 min.",
      dateFuture: "Elige hoy o un día anterior.",
      dateFuturePaid: "Un ingreso pagado es de hoy o antes. ¿Aún no cobrado? Elige Pendiente.",
      dateTooFar: "Un pago pendiente puede ser como mucho dentro de un año.",
      dateOld: "Elige un día de los últimos 10 años.",
      datePast: "Elige hoy o un día posterior.",
      signedOut: "Tu sesión ha terminado. Vuelve a entrar.",
      forbidden: "Tu plan no incluye esto.",
      invalid: "Revisa los campos e inténtalo de nuevo.",
      freeLimit: "Has llegado a las 15 candidaturas activas del plan Gratis.",
      notFound: "Esa oferta ya no está abierta.",
      rateLimited: "Demasiados intentos. Espera un momento.",
      generic: "No se pudo guardar. Lo que escribiste sigue aquí.",
      retry: "Reintentar",
    },
  },
};
