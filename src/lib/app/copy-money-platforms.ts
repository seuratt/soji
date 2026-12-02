import type { AppLocale } from "./copy";

/**
 * Dinheiro › Plataformas v2 (APP-528): list, platform panel (works, recent hours, details), hours import and the weekly
 * pulse dialog. Stage, cadence and work labels come from PLATFORMS_COPY and WORK_COPY (same words as v1).
 * `{x}` placeholders are filled with already formatted values.
 */
export type MoneyPlatformsCopy = {
  caption: string;
  captionOne: string;
  logHours: string;
  logHoursIn: string;
  more: string;
  add: string;
  importHours: string;
  listLabel: string;
  perHour: string;
  hoursMeta: string;
  rateMeta: string;
  pendingMeta: string;
  worksMeta: string;
  worksMetaOne: string;
  readOnly: string;
  /** `bodyRead` (APP-539 M10): read-only accounts have no add button, so the sentence does not offer one. */
  empty: { title: string; body: string; bodyRead: string; add: string };
  noPlatform: { title: string; meta: string; metaOne: string };
  panel: {
    close: string;
    stageMenu: string;
    stageAuto: string;
    stageAutoNow: string;
    works: string;
    hours: string;
    details: string;
    payouts: string;
    payoutsMeta: string;
    addWork: string;
    noWorks: string;
    noHours: string;
    showMoreHours: string;
    editDetails: string;
    addDetails: string;
    removeDetails: string;
    rate: string;
    cadence: string;
    payDay: string;
    notes: string;
    none: string;
    loadError: string;
    retry: string;
    workMonth: string;
    workTotal: string;
    workSince: string;
    fromApp: string;
    fromAppTitle: string;
    workEnded: string;
    workActions: string;
    sessionActions: string;
    remove: string;
    edit: string;
    pause: string;
    resume: string;
    end: string;
    noPlatformTitle: string;
    noPlatformBody: string;
    noFx: string;
    noFxHint: string;
  };
  toast: {
    stage: string;
    stageAuto: string;
    sessionRemoved: string;
    workRemoved: string;
    workSaved: string;
    workCreated: string;
    workStatus: { ACTIVE: string; PAUSED: string; ENDED: string };
    detailsSaved: string;
    detailsRemoved: string;
    undoChanged: string;
    undoNetwork: string;
    error: string;
    signedOut: string;
    forbidden: string;
    unknownPlatform: string;
  };
  details: { title: string; rate: string; rateHint: string; rateInvalid: string; currency: string; cadence: string; payDay: string; payDayHint: string; notes: string; save: string; cancel: string; nameTitle: string; name: string; nameRequired: string };
  work: { titleNew: string; titleEdit: string; name: string; nameRequired: string; company: string; payType: string; rate: string; rateInvalid: string; currency: string; period: string; start: string; end: string; status: string; notes: string; save: string; cancel: string };
  csv: { title: string; intro: string; file: string; fileHint: string; fileError: string; ready: string; readyNone: string; skipped: string; dupInFile: string; dupExisting: string; sample: string; import: string; done: string; doneSkipped: string; rule: string; error: string };
  pulse: {
    row: string;
    rowOne: string;
    meta: string;
    answer: string;
    done: string;
    doneMeta: string;
    results: string;
    title: string;
    step: string;
    next: string;
    back: string;
    send: string;
    sent: string;
    needAnswer: string;
    needOne: string;
    skip: string;
    skipped: string;
    resultsTitle: string;
    error: string;
  };
};

export const MONEY_PLATFORMS_COPY: Record<AppLocale, MoneyPlatformsCopy> = {
  en: {
    caption: "{n} platforms · hours in {month}: {h}",
    captionOne: "1 platform · hours in {month}: {h}",
    logHours: "Log hours",
    logHoursIn: "Log hours on {p}",
    more: "More actions",
    add: "Add platform",
    importHours: "Import hours (CSV)",
    listLabel: "Platforms",
    perHour: "real per hour",
    hoursMeta: "{h} this month",
    rateMeta: "rate {r}",
    pendingMeta: "+{a} pending",
    worksMeta: "{n} active projects",
    worksMetaOne: "1 active project",
    readOnly: "Read-only: renew SOJI Pro to log hours and edit platforms.",
    empty: { title: "No platforms yet", body: "They appear by themselves from your applications, work and money, or add one now.", bodyRead: "They appear by themselves from your applications, work and money.", add: "Add platform" },
    noPlatform: { title: "Work without a platform", meta: "{n} jobs with no platform or client written", metaOne: "1 job with no platform or client written" },
    panel: {
      close: "Close",
      stageMenu: "Stage: {s}",
      stageAuto: "Automatic (from applications and work)",
      stageAutoNow: "automatic",
      works: "Work",
      hours: "Recent hours",
      details: "Details",
      payouts: "Ways to get paid",
      payoutsMeta: "Fees and how long each method takes",
      addWork: "New work",
      noWorks: "No work on this platform yet.",
      noHours: "No hours logged on this platform yet.",
      showMoreHours: "Show {n} more",
      editDetails: "Edit details",
      addDetails: "Add details",
      removeDetails: "Remove details",
      rate: "Rate",
      cadence: "Paid",
      payDay: "Payday",
      notes: "Notes",
      none: "—",
      loadError: "Could not load this platform.",
      retry: "Try again",
      workMonth: "{a} this month",
      workTotal: "{a} in total",
      workSince: "since {d}",
      fromApp: "from your application",
      fromAppTitle: "from the application: {t}",
      workEnded: "ended {d}",
      workActions: "Actions for {t}",
      sessionActions: "Actions for the hours of {d}",
      remove: "Delete",
      edit: "Edit",
      pause: "Pause",
      resume: "Resume",
      end: "End",
      noPlatformTitle: "Work without a platform",
      noPlatformBody: "Write the platform or client in a job to group it with that platform.",
      noFx: "{n} incomes without exchange rate left out",
      noFxHint: "These incomes have no value in your base currency, so they are not in the totals. Check them in Transactions.",
    },
    toast: {
      stage: "Stage: {s}",
      stageAuto: "Stage back to automatic",
      sessionRemoved: "Hours deleted",
      workRemoved: "Work deleted",
      workSaved: "Work saved",
      workCreated: "Work added",
      workStatus: { ACTIVE: "Work resumed", PAUSED: "Work paused", ENDED: "Work ended" },
      detailsSaved: "Details saved",
      detailsRemoved: "Details removed",
      undoChanged: "This changed meanwhile; it can no longer be undone.",
      undoNetwork: "No connection. Try again.",
      error: "Could not save. Try again.",
      signedOut: "Your session ended. Sign in again.",
      forbidden: "Your plan does not allow this.",
      unknownPlatform: "This platform is not in your list.",
    },
    details: { title: "Details of {p}", rate: "Rate per hour", rateHint: "e.g. 25 or 25.50", rateInvalid: "Write a rate of 0 or more, e.g. 25.50.", currency: "Currency", cadence: "Paid", payDay: "Payday", payDayHint: "e.g. every Friday, the 15th of each month", notes: "Notes", save: "Save", cancel: "Cancel", nameTitle: "Add platform", name: "Name", nameRequired: "Write the platform's name." },
    work: { titleNew: "New work", titleEdit: "Edit work", name: "What you do", nameRequired: "Write what you do, e.g. AI rater.", company: "Platform or client", payType: "Pay", rate: "Rate", rateInvalid: "Write a rate of 0 or more.", currency: "Currency", period: "Period", start: "Started", end: "Ended", status: "Status", notes: "Notes", save: "Save", cancel: "Cancel" },
    csv: {
      title: "Import hours from a spreadsheet",
      intro: "A CSV with date, platform and hours (note optional). Hours can be 2h30, 2.5, 1:45, or a minutes column.",
      file: "CSV file",
      fileHint: ".csv up to 2 MB",
      fileError: "Could not read this file.",
      ready: "{n} rows ready",
      readyNone: "No row has a date, a platform and hours yet. Check the header row.",
      skipped: "{n} rows left out (date, platform or hours missing, or a date in the future)",
      dupInFile: "{n} repeated in the file, left out",
      dupExisting: "{n} already saved, left out",
      sample: "First rows",
      import: "Import {n}",
      done: "{n} rows of hours imported",
      doneSkipped: "{n} imported, {s} left out by the checks",
      rule: "Hours are for today or earlier, at most 10 years back.",
      error: "Could not import. Try again.",
    },
    pulse: {
      row: "{n} questions about this week",
      rowOne: "1 question about this week",
      meta: "Pilot · results only appear as totals, from 5 answers in the week",
      answer: "Answer",
      done: "Answered this week",
      doneMeta: "You can change your answers until Sunday",
      results: "See",
      title: "This week on the platforms",
      step: "{i} of {n} · {p}",
      next: "Next",
      back: "Back",
      send: "Send",
      sent: "Answers sent. Thank you.",
      needAnswer: "Choose one answer to each question.",
      needOne: "Answer for at least one platform.",
      skip: "I don't use this platform",
      skipped: "Skipped",
      resultsTitle: "Everyone's answers this week",
      error: "Could not send. Try again.",
    },
  },
  pt: {
    caption: "{n} plataformas · horas de {month}: {h}",
    captionOne: "1 plataforma · horas de {month}: {h}",
    logHours: "Registar horas",
    logHoursIn: "Registar horas em {p}",
    more: "Mais ações",
    add: "Adicionar plataforma",
    importHours: "Importar horas (CSV)",
    listLabel: "Plataformas",
    perHour: "por hora real",
    hoursMeta: "{h} este mês",
    rateMeta: "tarifa {r}",
    pendingMeta: "+{a} pendente",
    worksMeta: "{n} projetos ativos",
    worksMetaOne: "1 projeto ativo",
    readOnly: "Só leitura: renova o SOJI Pro para registar horas e editar plataformas.",
    empty: { title: "Ainda não há plataformas", body: "Aparecem sozinhas a partir das candidaturas, dos trabalhos e do dinheiro, ou adiciona uma agora.", bodyRead: "Aparecem sozinhas a partir das candidaturas, dos trabalhos e do dinheiro.", add: "Adicionar plataforma" },
    noPlatform: { title: "Trabalhos sem plataforma", meta: "{n} trabalhos sem plataforma nem cliente escritos", metaOne: "1 trabalho sem plataforma nem cliente escritos" },
    panel: {
      close: "Fechar",
      stageMenu: "Fase: {s}",
      stageAuto: "Automática (pelas candidaturas e trabalhos)",
      stageAutoNow: "automática",
      works: "Trabalhos",
      hours: "Horas recentes",
      details: "Detalhes",
      payouts: "Formas de receber",
      payoutsMeta: "Comissões e quanto demora cada forma",
      addWork: "Novo trabalho",
      noWorks: "Ainda não há trabalhos nesta plataforma.",
      noHours: "Ainda não registaste horas nesta plataforma.",
      showMoreHours: "Mostrar mais {n}",
      editDetails: "Editar detalhes",
      addDetails: "Adicionar detalhes",
      removeDetails: "Remover detalhes",
      rate: "Tarifa",
      cadence: "Pagamento",
      payDay: "Dia de pagamento",
      notes: "Notas",
      none: "—",
      loadError: "Não foi possível carregar esta plataforma.",
      retry: "Tentar outra vez",
      workMonth: "{a} este mês",
      workTotal: "{a} no total",
      workSince: "desde {d}",
      fromApp: "da tua candidatura",
      fromAppTitle: "da candidatura: {t}",
      workEnded: "terminou a {d}",
      workActions: "Ações para {t}",
      sessionActions: "Ações para as horas de {d}",
      remove: "Apagar",
      edit: "Editar",
      pause: "Pausar",
      resume: "Retomar",
      end: "Terminar",
      noPlatformTitle: "Trabalhos sem plataforma",
      noPlatformBody: "Escreve a plataforma ou o cliente num trabalho para o juntar a essa plataforma.",
      noFx: "{n} ganhos sem câmbio ficam de fora",
      noFxHint: "Estes ganhos não têm valor na tua moeda base, por isso não entram nos totais. Revê-os em Movimentos.",
    },
    toast: {
      stage: "Fase: {s}",
      stageAuto: "Fase de volta a automática",
      sessionRemoved: "Horas apagadas",
      workRemoved: "Trabalho apagado",
      workSaved: "Trabalho guardado",
      workCreated: "Trabalho adicionado",
      workStatus: { ACTIVE: "Trabalho retomado", PAUSED: "Trabalho pausado", ENDED: "Trabalho terminado" },
      detailsSaved: "Detalhes guardados",
      detailsRemoved: "Detalhes removidos",
      undoChanged: "Isto mudou entretanto; já não dá para desfazer.",
      undoNetwork: "Sem ligação. Tenta outra vez.",
      error: "Não foi possível guardar. Tenta outra vez.",
      signedOut: "A sessão terminou. Entra outra vez.",
      forbidden: "O teu plano não permite isto.",
      unknownPlatform: "Esta plataforma não está na tua lista.",
    },
    details: { title: "Detalhes de {p}", rate: "Tarifa por hora", rateHint: "ex.: 25 ou 25,50", rateInvalid: "Escreve uma tarifa de 0 ou mais, ex.: 25,50.", currency: "Moeda", cadence: "Pagamento", payDay: "Dia de pagamento", payDayHint: "ex.: todas as sextas, dia 15 de cada mês", notes: "Notas", save: "Guardar", cancel: "Cancelar", nameTitle: "Adicionar plataforma", name: "Nome", nameRequired: "Escreve o nome da plataforma." },
    work: { titleNew: "Novo trabalho", titleEdit: "Editar trabalho", name: "O que fazes", nameRequired: "Escreve o que fazes, ex.: avaliador de IA.", company: "Plataforma ou cliente", payType: "Pagamento", rate: "Tarifa", rateInvalid: "Escreve uma tarifa de 0 ou mais.", currency: "Moeda", period: "Período", start: "Começou", end: "Terminou", status: "Estado", notes: "Notas", save: "Guardar", cancel: "Cancelar" },
    csv: {
      title: "Importar horas de uma folha de cálculo",
      intro: "Um CSV com data, plataforma e horas (nota opcional). As horas podem ser 2h30, 2,5, 1:45 ou uma coluna de minutos.",
      file: "Ficheiro CSV",
      fileHint: ".csv até 2 MB",
      fileError: "Não foi possível ler este ficheiro.",
      ready: "{n} linhas prontas",
      readyNone: "Nenhuma linha tem data, plataforma e horas. Verifica a linha dos cabeçalhos.",
      skipped: "{n} linhas ficam de fora (sem data, plataforma ou horas, ou com data no futuro)",
      dupInFile: "{n} repetidas no ficheiro, ignoradas",
      dupExisting: "{n} já existiam, ignoradas",
      sample: "Primeiras linhas",
      import: "Importar {n}",
      done: "{n} linhas de horas importadas",
      doneSkipped: "{n} importadas, {s} ficaram de fora nas verificações",
      rule: "As horas são de hoje ou antes, até 10 anos para trás.",
      error: "Não foi possível importar. Tenta outra vez.",
    },
    pulse: {
      row: "{n} perguntas sobre esta semana",
      rowOne: "1 pergunta sobre esta semana",
      meta: "Piloto · os resultados só aparecem em totais, a partir de 5 respostas na semana",
      answer: "Responder",
      done: "Respondido esta semana",
      doneMeta: "Podes mudar as respostas até domingo",
      results: "Ver",
      title: "Esta semana nas plataformas",
      step: "{i} de {n} · {p}",
      next: "Seguinte",
      back: "Anterior",
      send: "Enviar",
      sent: "Respostas enviadas. Obrigado.",
      needAnswer: "Escolhe uma resposta a cada pergunta.",
      needOne: "Responde sobre pelo menos uma plataforma.",
      skip: "Não uso esta plataforma",
      skipped: "Saltada",
      resultsTitle: "As respostas de todos esta semana",
      error: "Não foi possível enviar. Tenta outra vez.",
    },
  },
  es: {
    caption: "{n} plataformas · horas de {month}: {h}",
    captionOne: "1 plataforma · horas de {month}: {h}",
    logHours: "Registrar horas",
    logHoursIn: "Registrar horas en {p}",
    more: "Más acciones",
    add: "Añadir plataforma",
    importHours: "Importar horas (CSV)",
    listLabel: "Plataformas",
    perHour: "por hora real",
    hoursMeta: "{h} este mes",
    rateMeta: "tarifa {r}",
    pendingMeta: "+{a} pendiente",
    worksMeta: "{n} proyectos activos",
    worksMetaOne: "1 proyecto activo",
    readOnly: "Solo lectura: renueva SOJI Pro para registrar horas y editar plataformas.",
    empty: { title: "Aún no hay plataformas", body: "Aparecen solas a partir de candidaturas, trabajos y dinero, o añade una ahora.", bodyRead: "Aparecen solas a partir de candidaturas, trabajos y dinero.", add: "Añadir plataforma" },
    noPlatform: { title: "Trabajos sin plataforma", meta: "{n} trabajos sin plataforma ni cliente escritos", metaOne: "1 trabajo sin plataforma ni cliente escritos" },
    panel: {
      close: "Cerrar",
      stageMenu: "Fase: {s}",
      stageAuto: "Automática (por candidaturas y trabajos)",
      stageAutoNow: "automática",
      works: "Trabajos",
      hours: "Horas recientes",
      details: "Detalles",
      payouts: "Formas de cobrar",
      payoutsMeta: "Comisiones y cuánto tarda cada forma",
      addWork: "Nuevo trabajo",
      noWorks: "Aún no hay trabajos en esta plataforma.",
      noHours: "Aún no has registrado horas en esta plataforma.",
      showMoreHours: "Mostrar {n} más",
      editDetails: "Editar detalles",
      addDetails: "Añadir detalles",
      removeDetails: "Quitar detalles",
      rate: "Tarifa",
      cadence: "Pago",
      payDay: "Día de pago",
      notes: "Notas",
      none: "—",
      loadError: "No se pudo cargar esta plataforma.",
      retry: "Intentar de nuevo",
      workMonth: "{a} este mes",
      workTotal: "{a} en total",
      workSince: "desde {d}",
      fromApp: "de tu candidatura",
      fromAppTitle: "de la candidatura: {t}",
      workEnded: "terminó el {d}",
      workActions: "Acciones para {t}",
      sessionActions: "Acciones para las horas del {d}",
      remove: "Borrar",
      edit: "Editar",
      pause: "Pausar",
      resume: "Reanudar",
      end: "Terminar",
      noPlatformTitle: "Trabajos sin plataforma",
      noPlatformBody: "Escribe la plataforma o el cliente en un trabajo para juntarlo con esa plataforma.",
      noFx: "{n} ingresos sin tipo de cambio quedan fuera",
      noFxHint: "Estos ingresos no tienen valor en tu moneda base, así que no entran en los totales. Revísalos en Movimientos.",
    },
    toast: {
      stage: "Fase: {s}",
      stageAuto: "Fase de vuelta a automática",
      sessionRemoved: "Horas borradas",
      workRemoved: "Trabajo borrado",
      workSaved: "Trabajo guardado",
      workCreated: "Trabajo añadido",
      workStatus: { ACTIVE: "Trabajo reanudado", PAUSED: "Trabajo pausado", ENDED: "Trabajo terminado" },
      detailsSaved: "Detalles guardados",
      detailsRemoved: "Detalles quitados",
      undoChanged: "Esto cambió mientras tanto; ya no se puede deshacer.",
      undoNetwork: "Sin conexión. Inténtalo de nuevo.",
      error: "No se pudo guardar. Inténtalo de nuevo.",
      signedOut: "Tu sesión terminó. Vuelve a entrar.",
      forbidden: "Tu plan no permite esto.",
      unknownPlatform: "Esta plataforma no está en tu lista.",
    },
    details: { title: "Detalles de {p}", rate: "Tarifa por hora", rateHint: "ej.: 25 o 25,50", rateInvalid: "Escribe una tarifa de 0 o más, ej.: 25,50.", currency: "Moneda", cadence: "Pago", payDay: "Día de pago", payDayHint: "ej.: cada viernes, el día 15 de cada mes", notes: "Notas", save: "Guardar", cancel: "Cancelar", nameTitle: "Añadir plataforma", name: "Nombre", nameRequired: "Escribe el nombre de la plataforma." },
    work: { titleNew: "Nuevo trabajo", titleEdit: "Editar trabajo", name: "Qué haces", nameRequired: "Escribe qué haces, ej.: evaluador de IA.", company: "Plataforma o cliente", payType: "Pago", rate: "Tarifa", rateInvalid: "Escribe una tarifa de 0 o más.", currency: "Moneda", period: "Periodo", start: "Empezó", end: "Terminó", status: "Estado", notes: "Notas", save: "Guardar", cancel: "Cancelar" },
    csv: {
      title: "Importar horas de una hoja de cálculo",
      intro: "Un CSV con fecha, plataforma y horas (nota opcional). Las horas pueden ser 2h30, 2,5, 1:45 o una columna de minutos.",
      file: "Archivo CSV",
      fileHint: ".csv hasta 2 MB",
      fileError: "No se pudo leer este archivo.",
      ready: "{n} filas listas",
      readyNone: "Ninguna fila tiene fecha, plataforma y horas. Revisa la fila de cabeceras.",
      skipped: "{n} filas quedan fuera (sin fecha, plataforma u horas, o con fecha en el futuro)",
      dupInFile: "{n} repetidas en el archivo, ignoradas",
      dupExisting: "{n} ya existían, ignoradas",
      sample: "Primeras filas",
      import: "Importar {n}",
      done: "{n} filas de horas importadas",
      doneSkipped: "{n} importadas, {s} quedaron fuera en las comprobaciones",
      rule: "Las horas son de hoy o antes, hasta 10 años atrás.",
      error: "No se pudo importar. Inténtalo de nuevo.",
    },
    pulse: {
      row: "{n} preguntas sobre esta semana",
      rowOne: "1 pregunta sobre esta semana",
      meta: "Piloto · los resultados solo aparecen en totales, a partir de 5 respuestas en la semana",
      answer: "Responder",
      done: "Respondido esta semana",
      doneMeta: "Puedes cambiar las respuestas hasta el domingo",
      results: "Ver",
      title: "Esta semana en las plataformas",
      step: "{i} de {n} · {p}",
      next: "Siguiente",
      back: "Anterior",
      send: "Enviar",
      sent: "Respuestas enviadas. Gracias.",
      needAnswer: "Elige una respuesta a cada pregunta.",
      needOne: "Responde sobre al menos una plataforma.",
      skip: "No uso esta plataforma",
      skipped: "Saltada",
      resultsTitle: "Las respuestas de todos esta semana",
      error: "No se pudo enviar. Inténtalo de nuevo.",
    },
  },
};
