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
  errors: Record<"signed_out" | "forbidden" | "not_found" | "invalid" | "free_limit" | "week_limit" | "date_too_far" | "date_too_old", string>;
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
    /** ⋯ menu link to the Calendar page (its own destination since the calendar move). */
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
    /** Bug 27/11: moving to "A trabalhar" adds the project under its platform in Dinheiro. */
    addedToPlatform: string;
    addedNoPlatform: string;
    seeInMoney: string;
    removed: string;
    noReply: string;
    event: { INTERVIEW: string; TEST: string };
    prepared: string;
    empty: { title: string; body: string; primary: string; primaryFree: string; secondary: string };
    noResults: { title: string; stageTitle: string; body: string; stageBody: string; clearSearch: string; clearStage: string };
    undo: { changed: string; freeLimit: string; duplicate: string; network: string };
    noteDialog: { title: string; hint: string; save: string; saved: string; tooLong: string };
    /** APP-520: Lista/Quadro, the board, the application panel and the import. */
    view: { label: string; list: string; board: string };
    /** Gender-neutral title of the "hired" dialog in v2 (APP-520 QA M8); v1 keeps `hired.title`. */
    hiredTitle: string;
    board: { label: string; dropHere: string; moveTo: string; closedNote: string; closedNoteOne: string; scrollHint: string; openList: string; cardHint: string };
    panel: {
      close: string;
      loadError: string;
      retry: string;
      history: string;
      inProgress: string;
      done: string;
      hidden: string;
      notes: string;
      notesHint: string;
      saving: string;
      saved: string;
      saveError: string;
      retrySave: string;
      lost: string;
      reopen: string;
      count: string;
      cv: string;
      cvNone: string;
      cvDeleted: string;
      cvLink: string;
      download: string;
      reminders: string;
      nextEvent: string;
      autoReminder: string;
      noReminders: string;
      newReminder: string;
      event: { change: string; add: string; kind: string; interview: string; test: string; date: string; time: string; save: string; cancel: string; remove: string; saved: string; removed: string };
      train: string;
      trainBody: string;
      openJob: string;
      appliedOn: string;
      missing: string;
    };
    importDialog: { title: string; intro: string; file: string; fileHint: string; preview: string; dupes: string; dupesOne: string; unclosed: string; columns: string; none: string; import: string; done: string; limited: string; error: string; tooBig: string; wrongType: string };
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
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", not_found: "That application no longer exists.", invalid: "Check the fields and try again.", free_limit: "The free plan tracks up to 15 active applications. Close one (rejected, no reply) or try SOJI Pro.", week_limit: "You used your 10 applications this week on the free plan. They come back on Monday, or apply without limits with SOJI Pro.", date_too_far: "Pick a date within the next 12 months.", date_too_old: "Pick a date within the last 12 months." },
    sample: ["Example · AI trainer", "Example · Response rating", "Example · Annotation", "Example · Translation"],
    v2: {
      intro: "Everything you saved or applied to.",
      freeIntro: "{n} of {max} active applications on the free plan.",
      freeFull: "You've reached the free plan's {max} active applications. Close one (rejected, no reply) to add another, or try SOJI Pro.",
      add: "Application",
      agenda: "View in calendar",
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
      addedToPlatform: "Added to {p} in Money",
      addedNoPlatform: "Added to the projects without a platform",
      seeInMoney: "See",
      removed: "Application deleted",
      noReply: "No reply for {n} days",
      event: { INTERVIEW: "Interview · {when}", TEST: "Test · {when}" },
      prepared: "Preparation ready",
      empty: { title: "No applications saved yet", body: "Save a job in Jobs, or add an application you made somewhere else.", primary: "See jobs for you", primaryFree: "See jobs", secondary: "Add by hand" },
      noResults: { title: "No application matches “{q}”", stageTitle: "No applications in {s}", body: "Try another word or see every status.", stageBody: "When one reaches this status, it shows here.", clearSearch: "Clear search", clearStage: "See all" },
      undo: { changed: "This application changed meanwhile, so it can no longer be undone.", freeLimit: "The free plan keeps up to 15 active. Close one to restore this.", duplicate: "This job is already back in your applications.", network: "No connection. Try again." },
      noteDialog: { title: "Note", hint: "Only you see this.", save: "Save note", saved: "Note saved", tooLong: "Keep it under 5,000 characters." },
      view: { label: "View", list: "List", board: "Board" },
      hiredTitle: "You got the job!",
      board: { label: "Applications board", dropHere: "Drag here", moveTo: "Move to", closedNote: "{n} closed in the list", closedNoteOne: "1 closed in the list", scrollHint: "More columns: scroll sideways", openList: "See in the list", cardHint: "Enter opens it, M moves it." },
      panel: {
        close: "Close",
        loadError: "Could not load this application.",
        retry: "Try again",
        history: "History",
        inProgress: "Now",
        done: "Before",
        hidden: "{n} earlier steps",
        notes: "Notes",
        notesHint: "Only you see these. Saved as you type.",
        saving: "Saving…",
        saved: "Saved",
        saveError: "Not saved",
        retrySave: "Try again",
        lost: "Your notes were not saved.",
        reopen: "Open",
        count: "{n} / {max}",
        cv: "CV sent",
        cvNone: "No CV linked",
        cvDeleted: "CV deleted",
        cvLink: "CV version",
        download: "Download PDF",
        reminders: "Reminders",
        nextEvent: "{kind} on {when}",
        autoReminder: "Reminder on {date} if there is no reply",
        noReminders: "No reminders for this application.",
        newReminder: "New reminder",
        event: { change: "Change", add: "Book an interview or test", kind: "Type", interview: "Interview", test: "Test", date: "Date", time: "Time", save: "Save", cancel: "Cancel", remove: "Remove date", saved: "{kind} on {when}", removed: "Date removed" },
        train: "Practise the interview",
        trainBody: "Questions for this role, with feedback.",
        openJob: "Open job",
        appliedOn: "Applied on {date}",
        missing: "That application no longer exists.",
      },
      importDialog: {
        title: "Import applications",
        intro: "A CSV exported from Huntr, Teal, Simplify or your own sheet. We recognise the job title, company, status, date, link and notes; duplicates are skipped.",
        file: "Choose a CSV file",
        fileHint: "or drag it here · .csv up to 2 MB",
        preview: "{n} rows ready · {skipped} skipped",
        dupes: "{n} repeated in the file, ignored",
        dupesOne: "1 repeated in the file, ignored",
        unclosed: "Line {line}: a quote is never closed. That line and the ones after it were left out; fix the file and choose it again.",
        columns: "Columns found: {cols}",
        none: "No rows could be read. Check the header row.",
        import: "Import {n}",
        done: "{n} imported, {skipped} skipped.",
        limited: "{n} active applications were left out: the free plan tracks up to 15 active.",
        error: "Could not import. Try again.",
        tooBig: "This file is over 2 MB.",
        wrongType: "Choose a .csv file.",
      },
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
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", not_found: "Essa candidatura já não existe.", invalid: "Verifica os campos e tenta outra vez.", free_limit: "O plano grátis acompanha até 15 candidaturas ativas. Fecha uma (rejeitada, sem resposta) ou experimenta o SOJI Pro.", week_limit: "Já usaste as 10 candidaturas desta semana no plano grátis. Voltam na segunda-feira, ou candidata-te sem limite com o SOJI Pro.", date_too_far: "Escolhe uma data nos próximos 12 meses.", date_too_old: "Escolhe uma data nos últimos 12 meses." },
    sample: ["Exemplo · AI trainer", "Exemplo · Avaliação de respostas", "Exemplo · Anotação", "Exemplo · Tradução"],
    v2: {
      intro: "Tudo o que guardaste ou a que te candidataste.",
      freeIntro: "{n} de {max} candidaturas ativas no plano Grátis.",
      freeFull: "Chegaste às {max} candidaturas ativas do plano Grátis. Fecha uma (rejeitada, sem resposta) para juntar outra, ou experimenta o SOJI Pro.",
      add: "Candidatura",
      agenda: "Ver no calendário",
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
      addedToPlatform: "Adicionado a {p} em Dinheiro",
      addedNoPlatform: "Adicionado aos trabalhos sem plataforma",
      seeInMoney: "Ver",
      removed: "Candidatura apagada",
      noReply: "Sem resposta há {n} dias",
      event: { INTERVIEW: "Entrevista · {when}", TEST: "Teste · {when}" },
      prepared: "Preparação pronta",
      empty: { title: "Ainda não guardaste candidaturas", body: "Guarda uma vaga em Vagas ou junta uma candidatura que fizeste noutro sítio.", primary: "Ver vagas para ti", primaryFree: "Ver vagas", secondary: "Adicionar à mão" },
      noResults: { title: "Nenhuma candidatura com «{q}»", stageTitle: "Nenhuma candidatura em {s}", body: "Experimenta outra palavra ou vê todos os estados.", stageBody: "Quando uma chegar a este estado, aparece aqui.", clearSearch: "Limpar pesquisa", clearStage: "Ver todas" },
      undo: { changed: "Esta candidatura mudou entretanto; já não dá para desfazer.", freeLimit: "No Grátis tens no máximo 15 ativas. Encerra uma para repor esta.", duplicate: "Esta vaga já voltou às tuas candidaturas.", network: "Sem ligação. Tenta outra vez." },
      noteDialog: { title: "Nota", hint: "Só tu vês isto.", save: "Guardar nota", saved: "Nota guardada", tooLong: "Escreve menos de 5000 caracteres." },
      view: { label: "Vista", list: "Lista", board: "Quadro" },
      hiredTitle: "Conseguiste o trabalho!",
      board: { label: "Quadro de candidaturas", dropHere: "Arrasta para aqui", moveTo: "Mover para", closedNote: "{n} encerradas na lista", closedNoteOne: "1 encerrada na lista", scrollHint: "Há mais colunas: desliza para o lado", openList: "Ver na lista", cardHint: "Enter abre, M move." },
      panel: {
        close: "Fechar",
        loadError: "Não foi possível carregar esta candidatura.",
        retry: "Tentar outra vez",
        history: "Linha do tempo",
        inProgress: "Agora",
        done: "Antes",
        hidden: "{n} passos anteriores",
        notes: "Notas",
        notesHint: "Só tu vês isto. Guardamos enquanto escreves.",
        saving: "A guardar…",
        saved: "Guardado",
        saveError: "Não guardado",
        retrySave: "Tentar outra vez",
        lost: "As notas não foram guardadas.",
        reopen: "Abrir",
        count: "{n} / {max}",
        cv: "CV enviado",
        cvNone: "Sem CV ligado",
        cvDeleted: "CV apagado",
        cvLink: "Versão do CV",
        download: "Descarregar PDF",
        reminders: "Lembretes",
        nextEvent: "{kind} a {when}",
        autoReminder: "Lembrete a {date} se não houver resposta",
        noReminders: "Sem lembretes para esta candidatura.",
        newReminder: "Novo lembrete",
        event: { change: "Alterar", add: "Marcar entrevista ou teste", kind: "Tipo", interview: "Entrevista", test: "Teste", date: "Data", time: "Hora", save: "Guardar", cancel: "Cancelar", remove: "Tirar a data", saved: "{kind} a {when}", removed: "Data retirada" },
        train: "Treinar entrevista",
        trainBody: "Perguntas para esta vaga, com feedback.",
        openJob: "Abrir vaga",
        appliedOn: "Candidatura a {date}",
        missing: "Esta candidatura já não existe.",
      },
      importDialog: {
        title: "Importar candidaturas",
        intro: "Um CSV exportado do Huntr, Teal, Simplify ou da tua folha. Reconhecemos o título, empresa, estado, data, ligação e notas; as repetidas ficam de fora.",
        file: "Escolher ficheiro CSV",
        fileHint: "ou arrasta-o para aqui · .csv até 2 MB",
        preview: "{n} linhas prontas · {skipped} de fora",
        dupes: "{n} repetidas no ficheiro, ignoradas",
        dupesOne: "1 repetida no ficheiro, ignorada",
        unclosed: "Linha {line}: há umas aspas por fechar. Essa linha e as seguintes ficaram de fora; corrige o ficheiro e escolhe-o outra vez.",
        columns: "Colunas encontradas: {cols}",
        none: "Não conseguimos ler nenhuma linha. Verifica a linha de cabeçalho.",
        import: "Importar {n}",
        done: "{n} importadas, {skipped} de fora.",
        limited: "{n} candidaturas ativas ficaram de fora: no Grátis acompanhas até 15 ativas.",
        error: "Não foi possível importar. Tenta outra vez.",
        tooBig: "Este ficheiro tem mais de 2 MB.",
        wrongType: "Escolhe um ficheiro .csv.",
      },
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
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", not_found: "Esa candidatura ya no existe.", invalid: "Revisa los campos e inténtalo de nuevo.", free_limit: "El plan gratis sigue hasta 15 candidaturas activas. Cierra una (rechazada, sin respuesta) o prueba SOJI Pro.", week_limit: "Ya usaste las 10 candidaturas de esta semana en el plan gratis. Vuelven el lunes, o postúlate sin límite con SOJI Pro.", date_too_far: "Elige una fecha en los próximos 12 meses.", date_too_old: "Elige una fecha de los últimos 12 meses." },
    sample: ["Ejemplo · AI trainer", "Ejemplo · Evaluación de respuestas", "Ejemplo · Anotación", "Ejemplo · Traducción"],
    v2: {
      intro: "Todo lo que guardaste o a lo que te presentaste.",
      freeIntro: "{n} de {max} candidaturas activas en el plan gratis.",
      freeFull: "Has llegado a las {max} candidaturas activas del plan gratis. Cierra una (rechazada, sin respuesta) para añadir otra, o prueba SOJI Pro.",
      add: "Candidatura",
      agenda: "Ver en el calendario",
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
      addedToPlatform: "Añadido a {p} en Dinero",
      addedNoPlatform: "Añadido a los trabajos sin plataforma",
      seeInMoney: "Ver",
      removed: "Candidatura eliminada",
      noReply: "Sin respuesta desde hace {n} días",
      event: { INTERVIEW: "Entrevista · {when}", TEST: "Prueba · {when}" },
      prepared: "Preparación lista",
      empty: { title: "Aún no has guardado candidaturas", body: "Guarda una oferta en Ofertas o añade una candidatura que hiciste en otro sitio.", primary: "Ver ofertas para ti", primaryFree: "Ver ofertas", secondary: "Añadir a mano" },
      noResults: { title: "Ninguna candidatura con «{q}»", stageTitle: "Ninguna candidatura en {s}", body: "Prueba otra palabra o mira todos los estados.", stageBody: "Cuando una llegue a este estado, aparecerá aquí.", clearSearch: "Borrar búsqueda", clearStage: "Ver todas" },
      undo: { changed: "Esta candidatura cambió mientras tanto; ya no se puede deshacer.", freeLimit: "En el plan gratis tienes como máximo 15 activas. Cierra una para restaurar esta.", duplicate: "Esta oferta ya volvió a tus candidaturas.", network: "Sin conexión. Inténtalo de nuevo." },
      noteDialog: { title: "Nota", hint: "Solo tú la ves.", save: "Guardar nota", saved: "Nota guardada", tooLong: "Escribe menos de 5000 caracteres." },
      view: { label: "Vista", list: "Lista", board: "Tablero" },
      hiredTitle: "¡Conseguiste el trabajo!",
      board: { label: "Tablero de candidaturas", dropHere: "Arrastra aquí", moveTo: "Mover a", closedNote: "{n} cerradas en la lista", closedNoteOne: "1 cerrada en la lista", scrollHint: "Hay más columnas: desliza hacia el lado", openList: "Ver en la lista", cardHint: "Enter la abre, M la mueve." },
      panel: {
        close: "Cerrar",
        loadError: "No se pudo cargar esta candidatura.",
        retry: "Intentar de nuevo",
        history: "Historial",
        inProgress: "Ahora",
        done: "Antes",
        hidden: "{n} pasos anteriores",
        notes: "Notas",
        notesHint: "Solo tú las ves. Se guardan mientras escribes.",
        saving: "Guardando…",
        saved: "Guardado",
        saveError: "No guardado",
        retrySave: "Intentar de nuevo",
        lost: "Las notas no se guardaron.",
        reopen: "Abrir",
        count: "{n} / {max}",
        cv: "CV enviado",
        cvNone: "Sin CV vinculado",
        cvDeleted: "CV eliminado",
        cvLink: "Versión del CV",
        download: "Descargar PDF",
        reminders: "Recordatorios",
        nextEvent: "{kind} el {when}",
        autoReminder: "Recordatorio el {date} si no hay respuesta",
        noReminders: "Sin recordatorios para esta candidatura.",
        newReminder: "Nuevo recordatorio",
        event: { change: "Cambiar", add: "Programar entrevista o prueba", kind: "Tipo", interview: "Entrevista", test: "Prueba", date: "Fecha", time: "Hora", save: "Guardar", cancel: "Cancelar", remove: "Quitar la fecha", saved: "{kind} el {when}", removed: "Fecha quitada" },
        train: "Practicar la entrevista",
        trainBody: "Preguntas para este puesto, con comentarios.",
        openJob: "Abrir vacante",
        appliedOn: "Candidatura el {date}",
        missing: "Esta candidatura ya no existe.",
      },
      importDialog: {
        title: "Importar candidaturas",
        intro: "Un CSV exportado de Huntr, Teal, Simplify o de tu hoja. Reconocemos el título, empresa, estado, fecha, enlace y notas; las repetidas se omiten.",
        file: "Elegir archivo CSV",
        fileHint: "o arrástralo aquí · .csv hasta 2 MB",
        preview: "{n} filas listas · {skipped} omitidas",
        dupes: "{n} repetidas en el archivo, ignoradas",
        dupesOne: "1 repetida en el archivo, ignorada",
        unclosed: "Línea {line}: hay unas comillas sin cerrar. Esa línea y las siguientes se omitieron; corrige el archivo y elígelo de nuevo.",
        columns: "Columnas encontradas: {cols}",
        none: "No se pudo leer ninguna fila. Revisa la fila de encabezado.",
        import: "Importar {n}",
        done: "{n} importadas, {skipped} omitidas.",
        limited: "{n} candidaturas activas se quedaron fuera: el plan Gratis sigue hasta 15 activas.",
        error: "No se pudo importar. Inténtalo de nuevo.",
        tooBig: "Este archivo supera 2 MB.",
        wrongType: "Elige un archivo .csv.",
      },
    },
  },
};
