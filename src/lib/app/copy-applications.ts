import type { AppLocale } from "./copy";
import type { ApplicationStatus } from "./profile-schema";

/** Applications screen copy (APP-071/072/075). Same parity rules as copy.ts (tested in copy.test.ts). */
type C = {
  title: string;
  intro: string;
  add: string;
  export: string;
  funnel: string;
  funnelSub: string;
  search: string;
  all: string;
  table: { job: string; status: string; applied: string; updated: string };
  view: { table: string; board: string };
  empty: { title: string; body: string };
  emptyCta: string;
  status: Record<ApplicationStatus, string>;
  sheet: { history: string; inProgress: string; done: string; hidden: string; notes: string; notesHint: string; save: string; saved: string; move: string; event: string; eventKind: string; interview: string; test: string; clear: string; open: string; remove: string; removeConfirm: string; removed: string; appliedOn: string; reminderOn: string };
  form: { title: string; heading: string; company: string; url: string; urlHint: string; statusLabel: string; create: string; cancel: string; added: string; titleRequired: string; urlInvalid: string };
  locked: { title: string; body: string };
  readOnly: string;
  errors: Record<"signed_out" | "forbidden" | "not_found" | "invalid" | "free_limit", string>;
  /** The "hired" moment (council 2026-11-18). */
  hired: { title: string; body: string; rate: string; currency: string; payType: string; hourly: string; task: string; cadence: string; payDay: string; payDayHint: string; save: string; skip: string; saved: string };
  /** Spec CV IA §10.1: which CV version went with the application. */
  cv: { label: string; none: string; deleted: string; ask: string; askBody: string; skip: string; saved: string; filtered: string; clearFilter: string; manage: string };
  sample: string[];
  /** Candidaturas v2 (APP-519). */
  v2: {
    intro: string;
    freeIntro: string;
    freeFull: string;
    add: string;
    agenda: string;
    interview: string;
    import: string;
    exportCsv: string;
    funnelLabel: string;
    search: string;
    searchLabel: string;
    clearSearch: string;
    closedGroup: string;
    count: string;
    countOne: string;
    changeStatus: string;
    moveTo: string;
    closeAs: string;
    rowMenu: string;
    openJob: string;
    note: string;
    reminder: string;
    reminderWhat: string;
    remove: string;
    moved: string;
    removed: string;
    noReply: string;
    event: { INTERVIEW: string; TEST: string };
    prepared: string;
    empty: { title: string; body: string; primary: string; primaryFree: string; secondary: string };
    noResults: { title: string; stageTitle: string; body: string; stageBody: string; clearSearch: string; clearStage: string };
    undo: { changed: string; freeLimit: string; duplicate: string; network: string };
    noteDialog: { title: string; hint: string; save: string; saved: string; tooLong: string };
  };
};

export const APPLICATIONS_COPY: Record<AppLocale, C> = {
  en: {
    title: "Applications",
    intro: "Every role you saved or applied to, with its status and history.",
    add: "Add application",
    export: "Export CSV",
    funnel: "Funnel",
    funnelSub: "current status",
    search: "Search title or company…",
    all: "All",
    table: { job: "Role", status: "Status", applied: "Applied", updated: "Updated" },
    view: { table: "Table", board: "Board" },
    empty: { title: "No applications yet.", body: "Open a job you like and save it, or prepare your CV and message for it." },
    emptyCta: "See jobs for you",
    status: { SAVED: "Saved", APPLIED: "Applied", TEST: "Test", INTERVIEW: "Interview", OFFER: "Offer", WORKING: "Working", REJECTED: "Rejected", NO_REPLY: "No reply", WITHDRAWN: "Withdrawn" },
    hired: { title: "You're hired. Well done!", body: "Add the rate and when you get paid. SOJI uses it for your real hourly pay and the platform's payday. You can change it later in Platforms.", rate: "Rate", currency: "Currency", payType: "Paid", hourly: "Per hour", task: "Per task", cadence: "How often", payDay: "Payday", payDayHint: "e.g. Tuesday, the 15th", save: "Save", skip: "Later", saved: "Saved. You'll find it in Platforms." },
    sheet: {
      history: "History",
      inProgress: "In progress",
      done: "Completed",
      hidden: "{n} earlier steps",
      notes: "Notes",
      notesHint: "Only you see these.",
      save: "Save",
      saved: "Saved",
      move: "Move to",
      event: "Next interview or test",
      eventKind: "Type",
      interview: "Interview",
      test: "Test",
      clear: "Clear",
      open: "Open job",
      remove: "Delete",
      removeConfirm: "Delete this application and its history?",
      removed: "Application deleted",
      appliedOn: "Applied on {date}",
      reminderOn: "Reminder on {date} if there is no reply",
    },
    form: { title: "Role title", heading: "New application", company: "Company or platform", url: "Link to the job", urlHint: "Optional. Paste the address of the job ad.", statusLabel: "Status", create: "Add", cancel: "Cancel", added: "Application added.", titleRequired: "Write the role title.", urlInvalid: "Use a link that starts with https://." },
    locked: { title: "Organise your applications", body: "Status per job, a reminder after 7 days without reply, interviews in the calendar." },
    cv: { label: "CV used", none: "None", deleted: "CV deleted", ask: "Which CV did you apply with?", askBody: "Pick the version you sent, so you can see later which CV gets replies.", skip: "Not now", saved: "CV saved on the application", filtered: "Applications sent with “{cv}”", clearFilter: "Show all", manage: "Manage CVs" },
    readOnly: "Read-only: renew to edit your applications again.",
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", not_found: "That application no longer exists.", invalid: "Check the fields and try again.", free_limit: "The free plan tracks up to 15 active applications. Close one (rejected, no reply) or try SOJI Pro." },
    sample: ["Example · AI trainer", "Example · Response rating", "Example · Annotation", "Example · Translation"],
    v2: {
      intro: "Everything you saved or applied to.",
      freeIntro: "{n} of {max} active applications on the free plan.",
      freeFull: "You've reached the free plan's {max} active applications. Close one (rejected, no reply) to add another, or try SOJI Pro.",
      add: "Application",
      agenda: "Calendar",
      interview: "Interview practice",
      import: "Import applications",
      exportCsv: "Export CSV",
      funnelLabel: "Filter by status",
      search: "Role or company",
      searchLabel: "Search applications",
      clearSearch: "Clear search",
      closedGroup: "Closed",
      count: "{n} applications",
      countOne: "1 application",
      changeStatus: "change status",
      moveTo: "Move to",
      closeAs: "Close as",
      rowMenu: "More actions for {t}",
      openJob: "Open job",
      note: "Note",
      reminder: "Reminder",
      reminderWhat: "Follow up: {t}",
      remove: "Delete",
      moved: "Moved to {s}",
      removed: "Application deleted",
      noReply: "No reply for {n} days",
      event: { INTERVIEW: "Interview · {when}", TEST: "Test · {when}" },
      prepared: "Preparation ready",
      empty: { title: "No applications saved yet", body: "Save a job in Jobs, or add an application you made somewhere else.", primary: "See jobs for you", primaryFree: "See jobs", secondary: "Add by hand" },
      noResults: { title: "No application matches “{q}”", stageTitle: "No applications in {s}", body: "Try another word or see every status.", stageBody: "When one reaches this status, it shows here.", clearSearch: "Clear search", clearStage: "See all" },
      undo: { changed: "This application changed meanwhile, so it can no longer be undone.", freeLimit: "The free plan keeps up to 15 active. Close one to restore this.", duplicate: "This job is already back in your applications.", network: "No connection. Try again." },
      noteDialog: { title: "Note", hint: "Only you see this.", save: "Save note", saved: "Note saved", tooLong: "Keep it under 5,000 characters." },
    },
  },
  pt: {
    title: "Candidaturas",
    intro: "Todas as vagas que guardaste ou a que te candidataste, com estado e histórico.",
    add: "Adicionar candidatura",
    export: "Exportar CSV",
    funnel: "Funil",
    funnelSub: "estado atual",
    search: "Procurar título ou empresa…",
    all: "Todas",
    table: { job: "Vaga", status: "Estado", applied: "Candidatura", updated: "Atualizada" },
    view: { table: "Tabela", board: "Quadro" },
    empty: { title: "Ainda não registaste candidaturas.", body: "Abre uma vaga de que gostes e guarda-a, ou prepara o CV e a mensagem para ela." },
    emptyCta: "Ver vagas para ti",
    status: { SAVED: "Guardada", APPLIED: "Candidatada", TEST: "Teste", INTERVIEW: "Entrevista", OFFER: "Oferta", WORKING: "A trabalhar", REJECTED: "Rejeitada", NO_REPLY: "Sem resposta", WITHDRAWN: "Desisti" },
    hired: { title: "Foste contratado. Parabéns!", body: "Junta a tarifa e quando te pagam. A SOJI usa isto para o teu ganho real por hora e para o dia de pagamento da plataforma. Podes mudar depois em Plataformas.", rate: "Tarifa", currency: "Moeda", payType: "Pagamento", hourly: "À hora", task: "À tarefa", cadence: "Frequência", payDay: "Dia de pagamento", payDayHint: "ex.: terça, dia 15", save: "Guardar", skip: "Mais tarde", saved: "Guardado. Encontras em Plataformas." },
    sheet: {
      history: "Histórico",
      inProgress: "Em curso",
      done: "Concluído",
      hidden: "{n} passos anteriores",
      notes: "Notas",
      notesHint: "Só tu vês isto.",
      save: "Guardar",
      saved: "Guardado",
      move: "Mover para",
      event: "Próxima entrevista ou teste",
      eventKind: "Tipo",
      interview: "Entrevista",
      test: "Teste",
      clear: "Limpar",
      open: "Abrir vaga",
      remove: "Apagar",
      removeConfirm: "Apagar esta candidatura e o histórico?",
      removed: "Candidatura apagada",
      appliedOn: "Candidatura a {date}",
      reminderOn: "Lembrete a {date} se não houver resposta",
    },
    form: { title: "Título da vaga", heading: "Nova candidatura", company: "Empresa ou plataforma", url: "Link da vaga", urlHint: "Opcional. Cola o endereço do anúncio.", statusLabel: "Estado", create: "Adicionar", cancel: "Cancelar", added: "Candidatura adicionada.", titleRequired: "Escreve o título da vaga.", urlInvalid: "Usa um link que comece por https://." },
    locked: { title: "Organiza as tuas candidaturas", body: "Estado de cada vaga, lembrete aos 7 dias sem resposta e entrevistas no calendário." },
    cv: { label: "CV usado", none: "Nenhum", deleted: "CV apagado", ask: "Com que CV te candidataste?", askBody: "Escolhe a versão que enviaste, para veres depois que CV tem mais respostas.", skip: "Agora não", saved: "CV guardado na candidatura", filtered: "Candidaturas enviadas com “{cv}”", clearFilter: "Mostrar todas", manage: "Gerir CVs" },
    readOnly: "Só leitura: renova para voltar a editar as candidaturas.",
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", not_found: "Essa candidatura já não existe.", invalid: "Verifica os campos e tenta outra vez.", free_limit: "O plano grátis acompanha até 15 candidaturas ativas. Fecha uma (rejeitada, sem resposta) ou experimenta o SOJI Pro." },
    sample: ["Exemplo · AI trainer", "Exemplo · Avaliação de respostas", "Exemplo · Anotação", "Exemplo · Tradução"],
    v2: {
      intro: "Tudo o que guardaste ou a que te candidataste.",
      freeIntro: "{n} de {max} candidaturas ativas no plano Grátis.",
      freeFull: "Chegaste às {max} candidaturas ativas do plano Grátis. Fecha uma (rejeitada, sem resposta) para juntar outra, ou experimenta o SOJI Pro.",
      add: "Candidatura",
      agenda: "Agenda",
      interview: "Treino de entrevista",
      import: "Importar candidaturas",
      exportCsv: "Exportar CSV",
      funnelLabel: "Filtrar por estado",
      search: "Título ou empresa",
      searchLabel: "Procurar candidaturas",
      clearSearch: "Limpar pesquisa",
      closedGroup: "Encerradas",
      count: "{n} candidaturas",
      countOne: "1 candidatura",
      changeStatus: "mudar estado",
      moveTo: "Mover para",
      closeAs: "Encerrar como",
      rowMenu: "Mais ações para {t}",
      openJob: "Abrir vaga",
      note: "Nota",
      reminder: "Lembrete",
      reminderWhat: "Seguimento: {t}",
      remove: "Apagar",
      moved: "Movida para {s}",
      removed: "Candidatura apagada",
      noReply: "Sem resposta há {n} dias",
      event: { INTERVIEW: "Entrevista · {when}", TEST: "Teste · {when}" },
      prepared: "Preparação pronta",
      empty: { title: "Ainda não guardaste candidaturas", body: "Guarda uma vaga em Vagas ou junta uma candidatura que fizeste noutro sítio.", primary: "Ver vagas para ti", primaryFree: "Ver vagas", secondary: "Adicionar à mão" },
      noResults: { title: "Nenhuma candidatura com «{q}»", stageTitle: "Nenhuma candidatura em {s}", body: "Experimenta outra palavra ou vê todos os estados.", stageBody: "Quando uma chegar a este estado, aparece aqui.", clearSearch: "Limpar pesquisa", clearStage: "Ver todas" },
      undo: { changed: "Esta candidatura mudou entretanto; já não dá para desfazer.", freeLimit: "No Grátis tens no máximo 15 ativas. Encerra uma para repor esta.", duplicate: "Esta vaga já voltou às tuas candidaturas.", network: "Sem ligação. Tenta outra vez." },
      noteDialog: { title: "Nota", hint: "Só tu vês isto.", save: "Guardar nota", saved: "Nota guardada", tooLong: "Escreve menos de 5000 caracteres." },
    },
  },
  es: {
    title: "Candidaturas",
    intro: "Todas las ofertas que guardaste o a las que te presentaste, con estado e historial.",
    add: "Añadir candidatura",
    export: "Exportar CSV",
    funnel: "Embudo",
    funnelSub: "estado actual",
    search: "Buscar título o empresa…",
    all: "Todas",
    table: { job: "Oferta", status: "Estado", applied: "Candidatura", updated: "Actualizada" },
    view: { table: "Tabla", board: "Tablero" },
    empty: { title: "Aún no has registrado candidaturas.", body: "Abre una oferta que te guste y guárdala, o prepara el CV y el mensaje para ella." },
    emptyCta: "Ver ofertas para ti",
    status: { SAVED: "Guardada", APPLIED: "Enviada", TEST: "Prueba", INTERVIEW: "Entrevista", OFFER: "Oferta", WORKING: "Trabajando", REJECTED: "Rechazada", NO_REPLY: "Sin respuesta", WITHDRAWN: "Retirada" },
    hired: { title: "Te han contratado. ¡Enhorabuena!", body: "Añade la tarifa y cuándo te pagan. SOJI lo usa para tu ingreso real por hora y el día de pago de la plataforma. Puedes cambiarlo después en Plataformas.", rate: "Tarifa", currency: "Moneda", payType: "Pago", hourly: "Por hora", task: "Por tarea", cadence: "Frecuencia", payDay: "Día de pago", payDayHint: "ej.: martes, el día 15", save: "Guardar", skip: "Más tarde", saved: "Guardado. Lo encuentras en Plataformas." },
    sheet: {
      history: "Historial",
      inProgress: "En curso",
      done: "Completado",
      hidden: "{n} pasos anteriores",
      notes: "Notas",
      notesHint: "Solo tú las ves.",
      save: "Guardar",
      saved: "Guardado",
      move: "Mover a",
      event: "Próxima entrevista o prueba",
      eventKind: "Tipo",
      interview: "Entrevista",
      test: "Prueba",
      clear: "Borrar",
      open: "Abrir oferta",
      remove: "Eliminar",
      removeConfirm: "¿Eliminar esta candidatura y su historial?",
      removed: "Candidatura eliminada",
      appliedOn: "Enviada el {date}",
      reminderOn: "Recordatorio el {date} si no hay respuesta",
    },
    form: { title: "Título de la oferta", heading: "Nueva candidatura", company: "Empresa o plataforma", url: "Enlace de la oferta", urlHint: "Opcional. Pega la dirección del anuncio.", statusLabel: "Estado", create: "Añadir", cancel: "Cancelar", added: "Candidatura añadida.", titleRequired: "Escribe el título de la oferta.", urlInvalid: "Usa un enlace que empiece por https://." },
    locked: { title: "Organiza tus candidaturas", body: "Estado de cada oferta, recordatorio a los 7 días sin respuesta y entrevistas en el calendario." },
    cv: { label: "CV usado", none: "Ninguno", deleted: "CV eliminado", ask: "¿Con qué CV te presentaste?", askBody: "Elige la versión que enviaste, para ver después qué CV recibe más respuestas.", skip: "Ahora no", saved: "CV guardado en la candidatura", filtered: "Candidaturas enviadas con “{cv}”", clearFilter: "Mostrar todas", manage: "Gestionar CVs" },
    readOnly: "Solo lectura: renueva para volver a editar tus candidaturas.",
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", not_found: "Esa candidatura ya no existe.", invalid: "Revisa los campos e inténtalo de nuevo.", free_limit: "El plan gratis sigue hasta 15 candidaturas activas. Cierra una (rechazada, sin respuesta) o prueba SOJI Pro." },
    sample: ["Ejemplo · AI trainer", "Ejemplo · Evaluación de respuestas", "Ejemplo · Anotación", "Ejemplo · Traducción"],
    v2: {
      intro: "Todo lo que guardaste o a lo que te presentaste.",
      freeIntro: "{n} de {max} candidaturas activas en el plan gratis.",
      freeFull: "Has llegado a las {max} candidaturas activas del plan gratis. Cierra una (rechazada, sin respuesta) para añadir otra, o prueba SOJI Pro.",
      add: "Candidatura",
      agenda: "Agenda",
      interview: "Práctica de entrevista",
      import: "Importar candidaturas",
      exportCsv: "Exportar CSV",
      funnelLabel: "Filtrar por estado",
      search: "Título o empresa",
      searchLabel: "Buscar candidaturas",
      clearSearch: "Borrar búsqueda",
      closedGroup: "Cerradas",
      count: "{n} candidaturas",
      countOne: "1 candidatura",
      changeStatus: "cambiar estado",
      moveTo: "Mover a",
      closeAs: "Cerrar como",
      rowMenu: "Más acciones para {t}",
      openJob: "Abrir oferta",
      note: "Nota",
      reminder: "Recordatorio",
      reminderWhat: "Seguimiento: {t}",
      remove: "Eliminar",
      moved: "Movida a {s}",
      removed: "Candidatura eliminada",
      noReply: "Sin respuesta desde hace {n} días",
      event: { INTERVIEW: "Entrevista · {when}", TEST: "Prueba · {when}" },
      prepared: "Preparación lista",
      empty: { title: "Aún no has guardado candidaturas", body: "Guarda una oferta en Ofertas o añade una candidatura que hiciste en otro sitio.", primary: "Ver ofertas para ti", primaryFree: "Ver ofertas", secondary: "Añadir a mano" },
      noResults: { title: "Ninguna candidatura con «{q}»", stageTitle: "Ninguna candidatura en {s}", body: "Prueba otra palabra o mira todos los estados.", stageBody: "Cuando una llegue a este estado, aparecerá aquí.", clearSearch: "Borrar búsqueda", clearStage: "Ver todas" },
      undo: { changed: "Esta candidatura cambió mientras tanto; ya no se puede deshacer.", freeLimit: "En el plan gratis tienes como máximo 15 activas. Cierra una para restaurar esta.", duplicate: "Esta oferta ya volvió a tus candidaturas.", network: "Sin conexión. Inténtalo de nuevo." },
      noteDialog: { title: "Nota", hint: "Solo tú la ves.", save: "Guardar nota", saved: "Nota guardada", tooLong: "Escribe menos de 5000 caracteres." },
    },
  },
};
