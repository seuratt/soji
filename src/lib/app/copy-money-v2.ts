import type { AppLocale } from "./copy";

/**
 * Copy for the v2 Dinheiro page shell (APP-525): header, the three tabs, the Ferramentas menu and the plan states.
 * Each tab's content copy lives in this file (Resumo, Movimentos) and in copy-money-platforms.ts (Plataformas).
 */
export type MoneyTab = "summary" | "movements" | "platforms";

export type MoneyV2Copy = {
  title: string;
  description: string;
  tabsLabel: string;
  tabs: Record<MoneyTab, string>;
  add: string;
  tools: string;
  toolItems: { vault: string; report: string; year: string; calculator: string; payouts: string; statement: string };
  back: string;
  footnote: string;
  locked: { title: string; body: string; trial: string; plan: string };
  summary: MoneySummaryCopy;
  movements: MoneyMovementsCopy;
};

/** Dinheiro › Movimentos (APP-527). `{x}` placeholders are filled with already formatted values. */
export type MoneyMovementsCopy = {
  /** APP-539 M1: ⋯ shortcut on an income without a project when one project clearly matches (v1 "Ligar a …"). */
  linkTo: string;
  linked: string;
  periodLabel: string;
  thisMonth: string;
  lastMonth: string;
  year: string;
  otherMonth: string;
  /** Placeholder inside the month select (short, fits next to the period on a phone). */
  otherMonthShort: string;
  typeLabel: string;
  types: { all: string; paid: string; pending: string; expense: string };
  add: string;
  more: string;
  importCsv: string;
  paste: string;
  exportCsv: string;
  listLabel: string;
  pendingCheck: string;
  pendingCheckOne: string;
  pendingCheckMeta: string;
  noFx: string;
  noFxHint: string;
  hoursMeta: string;
  pending: string;
  locked: string;
  categories: { fees: string; equipment: string; internet: string; software: string; other: string };
  expense: string;
  income: string;
  rowMenu: string;
  edit: string;
  duplicate: string;
  markPaid: string;
  remove: string;
  removed: string;
  paidDone: string;
  paidMoved: string;
  paidMovedSee: string;
  exportPeriod: string;
  exportAll: string;
  undoChanged: string;
  undoNetwork: string;
  emptyTitle: string;
  emptyTitleYear: string;
  emptyType: string;
  emptyBody: string;
  showAll: string;
  readOnly: string;
  errors: { invalid: string; not_found: string; closed: string; signed_out: string; forbidden: string; generic: string; date_future_paid: string; date_too_far: string; date_too_old: string };
  form: {
    titleNew: string;
    titleEdit: string;
    titleCopy: string;
    kind: string;
    date: string;
    amount: string;
    currency: string;
    platform: string;
    project: string;
    category: string;
    hours: string;
    hoursHint: string;
    status: string;
    statusPaid: string;
    statusPending: string;
    work: string;
    noWork: string;
    save: string;
    cancel: string;
    saved: string;
    created: string;
    amountInvalid: string;
    hoursInvalid: string;
    keepsNote: string;
    note: string;
    noteHint: string;
  };
  csv: {
    title: string;
    intro: string;
    file: string;
    fileHint: string;
    kind: string;
    currency: string;
    map: string;
    columns: { date: string; amount: string; currency: string; platform: string; hours: string; status: string };
    none: string;
    ready: string;
    readyNone: string;
    import: string;
    done: string;
    doneNone: string;
    fileError: string;
    decimal: string;
    decimalComma: string;
    decimalDot: string;
    sample: string;
    rejectedTitle: string;
    rejectedMore: string;
    reasons: { date: string; amount: string; negative: string; date_future_paid: string; date_too_far: string; date_too_old: string };
    skipped: string;
  };
};

/** Dinheiro › Resumo (APP-526). `{x}` placeholders are filled with already formatted values. */
export type MoneySummaryCopy = {
  received: string;
  pending: string;
  hours: string;
  perHour: string;
  noRate: string;
  missingFxOne: string;
  missingFxMany: string;
  missingFxReview: string;
  goalOtherCurrency: string;
  goalLine: string;
  goalEdit: string;
  goalLeft: string;
  goalLeftShort: string;
  goalDone: string;
  goalNone: string;
  goalSet: string;
  goalDialogTitle: string;
  goalAmount: string;
  goalHint: string;
  goalSave: string;
  goalRemove: string;
  goalSaved: string;
  goalRemoved: string;
  goalErrors: { invalid: string; generic: string };
  /** APP-539 B1: "Moeda base" line and dialog (was v1 "Somar em"). */
  base: { line: string; change: string; title: string; body: string; label: string; confirm: string; cancel: string; same: string; saved: string; error: string };
  goalPct: string;
  months: string;
  monthsChart: string;
  monthsOne: string;
  monthsSince: string;
  hourlyTitle: string;
  hourlyPlatforms: string;
  hourlyMeta: string;
  hourlyRate: string;
  hourlyEmpty: string;
  emptyTitle: string;
  emptyBody: string;
  emptyAdd: string;
  emptyPaste: string;
};

export const MONEY_V2_COPY: Record<AppLocale, MoneyV2Copy> = {
  en: {
    title: "Money",
    description: "A personal record, not accounting.",
    tabsLabel: "Money",
    tabs: { summary: "Summary", movements: "Transactions", platforms: "Platforms" },
    add: "Income",
    tools: "Tools",
    toolItems: { vault: "Tax vault", report: "Annual report", year: "Your year", calculator: "Rate calculator", payouts: "Ways to get paid", statement: "Monthly check" },
    back: "Money",
    footnote: "This is a personal record to help you keep track. It is not accounting or tax advice.",
    locked: {
      title: "See what you really earn",
      body: "Log income and hours per platform and see your real hourly rate, what is still to be paid and your month against a goal.",
      trial: "Try 7 days free",
      plan: "See Pro",
    },
    summary: {
      received: "Received in {month}",
      pending: "pending",
      hours: "worked",
      perHour: "real per hour",
      missingFxOne: "1 paid income without an exchange rate is not included",
      missingFxMany: "{n} paid incomes without an exchange rate are not included",
      missingFxReview: "Review",
      goalOtherCurrency: "Your goal is in {cur}; set it in {base}.",
      noRate: "—",
      goalLine: "Goal for {month} · {goal}",
      goalEdit: "Edit",
      goalLeft: "{left} to go · about {perDay} per working day.",
      goalLeftShort: "{left} to go.",
      goalDone: "Goal reached. Good month!",
      goalNone: "Set a goal for the month",
      goalSet: "Set goal",
      goalDialogTitle: "Goal for {month}",
      goalAmount: "Amount ({currency})",
      goalHint: "Leave it at 0 to remove the goal.",
      goalSave: "Save goal",
      goalRemove: "Remove goal",
      goalSaved: "Goal saved",
      goalRemoved: "Goal removed",
      goalErrors: { invalid: "Write an amount between 0 and 10 000 000.", generic: "Could not save. Try again." },
      base: {
        line: "Added up in {cur}",
        change: "Change currency",
        title: "Base currency",
        body: "Totals, the goal and the real hourly rate will show in the currency you choose, converted at each record's own day rate. Every record keeps its own currency. A goal set in another currency stops counting until you set it again.",
        label: "Add up in",
        confirm: "Add up in {cur}",
        cancel: "Cancel",
        same: "Choose another currency.",
        saved: "Now added up in {cur}",
        error: "Could not change the currency. Try again.",
      },
      goalPct: "{p} % of the goal",
      months: "Last months",
      monthsChart: "Received in the last months",
      monthsOne: "The chart of the last months appears from your 2nd month with records.",
      monthsSince: "You started logging in {month}. With 12 months the chart shows the whole year.",
      hourlyTitle: "What you really earn per hour",
      hourlyPlatforms: "Platforms",
      hourlyMeta: "{h} this month",
      hourlyRate: "rate {rate}",
      hourlyEmpty: "Log hours per platform to see your real hourly rate.",
      emptyTitle: "Log your first income",
      emptyBody: "Write what you received and the hours. You will see the month, what is still to be paid and your real hourly rate.",
      emptyAdd: "Log income",
      emptyPaste: "Paste from a sheet",
    },
    movements: {
      periodLabel: "Period",
      thisMonth: "{month}",
      lastMonth: "{month}",
      year: "{year}",
      otherMonth: "Other month…",
      otherMonthShort: "Month…",
      typeLabel: "Type",
      types: { all: "All", paid: "Paid", pending: "Pending", expense: "Expenses" },
      add: "Transaction",
      more: "More actions",
      importCsv: "Import CSV",
      paste: "Paste from a sheet",
      exportCsv: "Export CSV",
      listLabel: "Transactions",
      pendingCheck: "Check {n} pending payments",
      pendingCheckOne: "Check 1 pending payment",
      pendingCheckMeta: "Compare with what the platform paid",
      noFx: "no exchange rate",
      noFxHint: "Not counted in the totals: there was no rate for this day.",
      hoursMeta: "{h}",
      pending: "pending",
      locked: "in a closed monthly check",
      categories: { fees: "Fees", equipment: "Equipment", internet: "Internet", software: "Software", other: "Other expense" },
      expense: "Expense",
      income: "Income",
      rowMenu: "More actions for {t}",
      edit: "Edit",
      duplicate: "Duplicate",
      markPaid: "Mark as paid",
      linkTo: "Link to “{work}”",
      linked: "Linked to “{work}”",
      remove: "Delete",
      removed: "Transaction deleted",
      paidDone: "Marked as paid",
      paidMoved: "Marked as paid · moved to today ({d})",
      paidMovedSee: "See",
      exportPeriod: "Export this period",
      exportAll: "Export everything",
      undoChanged: "This transaction changed in the meantime; it can no longer be undone.",
      undoNetwork: "No connection. Try again.",
      emptyTitle: "No transactions in {month}",
      emptyTitleYear: "No transactions in {year}",
      emptyType: "No {type} in this period",
      emptyBody: "Log what you received or spent and it shows here, by day.",
      showAll: "Show all",
      readOnly: "Your plan can read and export, not change.",
      errors: {
        invalid: "Could not save. Check the fields.",
        not_found: "This transaction no longer exists.",
        closed: "This transaction is in a closed monthly check. Reopen the check to change it.",
        signed_out: "Your session ended. Sign in again.",
        forbidden: "Your plan cannot change transactions.",
        generic: "Something went wrong. Try again.",
        date_future_paid: "A paid amount cannot be in the future.",
        date_too_far: "Pick a date within the next 12 months.",
        date_too_old: "Pick a date in the last 10 years.",
      },
      form: {
        titleNew: "New transaction",
        titleEdit: "Edit transaction",
        titleCopy: "Duplicate transaction",
        kind: "Type",
        date: "Date",
        amount: "Amount",
        currency: "Currency",
        platform: "Platform or client",
        project: "Project",
        category: "Category",
        hours: "Hours worked",
        hoursHint: "Optional",
        status: "Status",
        statusPaid: "Paid",
        statusPending: "Pending",
        work: "Work",
        noWork: "No work",
        save: "Save",
        cancel: "Cancel",
        saved: "Transaction saved",
        created: "Transaction added",
        amountInvalid: "Write an amount above 0, e.g. 1,234.56.",
        hoursInvalid: "Write hours between 0 and 1000, e.g. 12.5.",
        keepsNote: "The note stays as it was.",
        note: "Note",
        noteHint: "Only you see it. Stored encrypted.",
      },
      csv: {
        title: "Import from CSV",
        intro: "Export your payments from the platform as CSV and match the columns. Up to 2 000 rows; repeated rows are skipped.",
        file: "CSV file",
        fileHint: ".csv up to 2 MB",
        kind: "These rows are",
        currency: "Currency when the file has none",
        map: "Which column is…",
        columns: { date: "Date", amount: "Amount", currency: "Currency", platform: "Platform", hours: "Hours", status: "Status" },
        none: "— none —",
        ready: "{n} rows ready",
        readyNone: "No row has a date and an amount yet.",
        import: "Import {n}",
        done: "{n} transactions imported",
        doneNone: "Nothing new to import: these rows are already here.",
        fileError: "Could not read this file.",
        decimal: "Decimal separator in the file",
        decimalComma: "Comma (1.500,50)",
        decimalDot: "Dot (1,500.50)",
        sample: "First rows",
        rejectedTitle: "Left out",
        rejectedMore: "+{n} more",
        reasons: { date: "line {l}: date missing or not a real day", amount: "line {l}: amount missing or not a number", negative: "line {l}: negative amount (refund?) in an income file", date_future_paid: "line {l}: paid in the future", date_too_far: "line {l}: more than 12 months ahead", date_too_old: "line {l}: more than 10 years ago" },
        skipped: "{n} rows left out by the checks",
      },
    },
  },
  pt: {
    title: "Dinheiro",
    description: "Registo pessoal, não é contabilidade.",
    tabsLabel: "Dinheiro",
    tabs: { summary: "Resumo", movements: "Movimentos", platforms: "Plataformas" },
    add: "Ganho",
    tools: "Ferramentas",
    toolItems: { vault: "Cofre de impostos", report: "Relatório anual", year: "O teu ano", calculator: "Calculadora de tarifa", payouts: "Formas de receber", statement: "Conferência mensal" },
    back: "Dinheiro",
    footnote: "Isto é um registo pessoal para te ajudar a acompanhar. Não é contabilidade nem aconselhamento fiscal.",
    locked: {
      title: "Vê quanto ganhas mesmo",
      body: "Regista ganhos e horas por plataforma e vê o teu valor real por hora, o que falta receber e o mês face a uma meta.",
      trial: "Experimentar 7 dias grátis",
      plan: "Ver o Pro",
    },
    summary: {
      received: "Recebido em {month}",
      pending: "pendente",
      hours: "trabalhadas",
      perHour: "por hora real",
      missingFxOne: "1 ganho pago sem câmbio não está incluído",
      missingFxMany: "{n} ganhos pagos sem câmbio não estão incluídos",
      missingFxReview: "Rever",
      goalOtherCurrency: "A tua meta está em {cur}; define-a em {base}.",
      noRate: "—",
      goalLine: "Meta de {month} · {goal}",
      goalEdit: "Editar",
      goalLeft: "Faltam {left} · cerca de {perDay} por dia útil.",
      goalLeftShort: "Faltam {left}.",
      goalDone: "Meta atingida. Bom mês!",
      goalNone: "Define uma meta para o mês",
      goalSet: "Definir meta",
      goalDialogTitle: "Meta de {month}",
      goalAmount: "Valor ({currency})",
      goalHint: "Deixa a 0 para tirar a meta.",
      goalSave: "Guardar meta",
      goalRemove: "Tirar a meta",
      goalSaved: "Meta guardada",
      goalRemoved: "Meta retirada",
      goalErrors: { invalid: "Escreve um valor entre 0 e 10 000 000.", generic: "Não foi possível guardar. Tenta outra vez." },
      base: {
        line: "Somado em {cur}",
        change: "Mudar moeda",
        title: "Moeda base",
        body: "Os totais, a meta e o valor por hora real passam a aparecer na moeda que escolheres, convertidos com o câmbio do dia de cada registo. Cada registo mantém a sua moeda. Uma meta definida noutra moeda deixa de contar até a definires outra vez.",
        label: "Somar em",
        confirm: "Somar em {cur}",
        cancel: "Cancelar",
        same: "Escolhe outra moeda.",
        saved: "Agora somado em {cur}",
        error: "Não foi possível mudar a moeda. Tenta outra vez.",
      },
      goalPct: "{p} % da meta",
      months: "Últimos meses",
      monthsChart: "Recebido nos últimos meses",
      monthsOne: "O gráfico dos últimos meses aparece a partir do 2.º mês com registos.",
      monthsSince: "Começaste a registar em {month}. Com 12 meses, o gráfico passa a mostrar o ano.",
      hourlyTitle: "Quanto ganhas mesmo por hora",
      hourlyPlatforms: "Plataformas",
      hourlyMeta: "{h} este mês",
      hourlyRate: "tarifa {rate}",
      hourlyEmpty: "Regista horas por plataforma para veres o teu valor real por hora.",
      emptyTitle: "Regista o primeiro ganho",
      emptyBody: "Escreve o que recebeste e as horas. Vês o mês, o que falta receber e o teu valor real por hora.",
      emptyAdd: "Registar ganho",
      emptyPaste: "Colar da folha",
    },
    movements: {
      periodLabel: "Período",
      thisMonth: "{month}",
      lastMonth: "{month}",
      year: "{year}",
      otherMonth: "Outro mês…",
      otherMonthShort: "Mês…",
      typeLabel: "Tipo",
      types: { all: "Todos", paid: "Pagos", pending: "Pendentes", expense: "Despesas" },
      add: "Movimento",
      more: "Mais ações",
      importCsv: "Importar CSV",
      paste: "Colar da folha",
      exportCsv: "Exportar CSV",
      listLabel: "Movimentos",
      pendingCheck: "Conferir {n} pagamentos pendentes",
      pendingCheckOne: "Conferir 1 pagamento pendente",
      pendingCheckMeta: "Compara com o que a plataforma pagou",
      noFx: "sem câmbio",
      noFxHint: "Não entra nos totais: não havia câmbio para este dia.",
      hoursMeta: "{h}",
      pending: "pendente",
      locked: "numa conferência fechada",
      categories: { fees: "Taxas", equipment: "Equipamento", internet: "Internet", software: "Software", other: "Outra despesa" },
      expense: "Despesa",
      income: "Ganho",
      rowMenu: "Mais ações para {t}",
      edit: "Editar",
      duplicate: "Duplicar",
      markPaid: "Marcar como pago",
      linkTo: "Ligar a “{work}”",
      linked: "Ligado a “{work}”",
      remove: "Apagar",
      removed: "Movimento apagado",
      paidDone: "Marcado como pago",
      paidMoved: "Marcado como pago · passou para hoje ({d})",
      paidMovedSee: "Ver",
      exportPeriod: "Exportar este período",
      exportAll: "Exportar tudo",
      undoChanged: "Este movimento mudou entretanto; já não dá para desfazer.",
      undoNetwork: "Sem ligação. Tenta outra vez.",
      emptyTitle: "Sem movimentos em {month}",
      emptyTitleYear: "Sem movimentos em {year}",
      emptyType: "Sem {type} neste período",
      emptyBody: "Regista o que recebeste ou gastaste e aparece aqui, por dia.",
      showAll: "Ver todos",
      readOnly: "O teu plano pode ver e exportar, não alterar.",
      errors: {
        invalid: "Não foi possível guardar. Revê os campos.",
        not_found: "Este movimento já não existe.",
        closed: "Este movimento está numa conferência fechada. Reabre a conferência para o alterar.",
        signed_out: "A sessão terminou. Entra outra vez.",
        forbidden: "O teu plano não permite alterar movimentos.",
        generic: "Algo correu mal. Tenta outra vez.",
        date_future_paid: "Um valor pago não pode ficar no futuro.",
        date_too_far: "Escolhe uma data nos próximos 12 meses.",
        date_too_old: "Escolhe uma data dos últimos 10 anos.",
      },
      form: {
        titleNew: "Novo movimento",
        titleEdit: "Editar movimento",
        titleCopy: "Duplicar movimento",
        kind: "Tipo",
        date: "Data",
        amount: "Valor",
        currency: "Moeda",
        platform: "Plataforma ou cliente",
        project: "Projeto",
        category: "Categoria",
        hours: "Horas trabalhadas",
        hoursHint: "Opcional",
        status: "Estado",
        statusPaid: "Pago",
        statusPending: "Pendente",
        work: "Trabalho",
        noWork: "Sem trabalho",
        save: "Guardar",
        cancel: "Cancelar",
        saved: "Movimento guardado",
        created: "Movimento acrescentado",
        amountInvalid: "Escreve um valor acima de 0, por exemplo 1.234,56.",
        hoursInvalid: "Escreve horas entre 0 e 1000, por exemplo 12,5.",
        keepsNote: "A nota fica como estava.",
        note: "Nota",
        noteHint: "Só tu vês. Guardada cifrada.",
      },
      csv: {
        title: "Importar de CSV",
        intro: "Exporta os pagamentos da plataforma em CSV e indica as colunas. Até 2 000 linhas; as repetidas são ignoradas.",
        file: "Ficheiro CSV",
        fileHint: ".csv até 2 MB",
        kind: "Estas linhas são",
        currency: "Moeda quando o ficheiro não tem",
        map: "Que coluna é…",
        columns: { date: "Data", amount: "Valor", currency: "Moeda", platform: "Plataforma", hours: "Horas", status: "Estado" },
        none: "— nenhuma —",
        ready: "{n} linhas prontas",
        readyNone: "Ainda nenhuma linha tem data e valor.",
        import: "Importar {n}",
        done: "{n} movimentos importados",
        doneNone: "Nada de novo para importar: estas linhas já cá estão.",
        fileError: "Não foi possível ler este ficheiro.",
        decimal: "Separador decimal no ficheiro",
        decimalComma: "Vírgula (1.500,50)",
        decimalDot: "Ponto (1,500.50)",
        sample: "Primeiras linhas",
        rejectedTitle: "Ficam de fora",
        rejectedMore: "+{n} linhas",
        reasons: { date: "linha {l}: sem data ou data impossível", amount: "linha {l}: sem valor ou valor ilegível", negative: "linha {l}: valor negativo (reembolso?) num ficheiro de ganhos", date_future_paid: "linha {l}: pago no futuro", date_too_far: "linha {l}: mais de 12 meses à frente", date_too_old: "linha {l}: há mais de 10 anos" },
        skipped: "{n} linhas ficaram de fora nas verificações",
      },
    },
  },
  es: {
    title: "Dinero",
    description: "Registro personal, no es contabilidad.",
    tabsLabel: "Dinero",
    tabs: { summary: "Resumen", movements: "Movimientos", platforms: "Plataformas" },
    add: "Ingreso",
    tools: "Herramientas",
    toolItems: { vault: "Hucha de impuestos", report: "Informe anual", year: "Tu año", calculator: "Calculadora de tarifa", payouts: "Formas de cobrar", statement: "Conciliación mensual" },
    back: "Dinero",
    footnote: "Esto es un registro personal para ayudarte a llevar la cuenta. No es contabilidad ni asesoramiento fiscal.",
    locked: {
      title: "Mira cuánto ganas de verdad",
      body: "Registra ingresos y horas por plataforma y ve tu valor real por hora, lo que falta por cobrar y el mes frente a una meta.",
      trial: "Probar 7 días gratis",
      plan: "Ver Pro",
    },
    summary: {
      received: "Recibido en {month}",
      pending: "pendiente",
      hours: "trabajadas",
      perHour: "por hora real",
      missingFxOne: "1 ingreso cobrado sin cambio no está incluido",
      missingFxMany: "{n} ingresos cobrados sin cambio no están incluidos",
      missingFxReview: "Revisar",
      goalOtherCurrency: "Tu meta está en {cur}; defínela en {base}.",
      noRate: "—",
      goalLine: "Meta de {month} · {goal}",
      goalEdit: "Editar",
      goalLeft: "Faltan {left} · unos {perDay} por día laborable.",
      goalLeftShort: "Faltan {left}.",
      goalDone: "Meta alcanzada. ¡Buen mes!",
      goalNone: "Define una meta para el mes",
      goalSet: "Definir meta",
      goalDialogTitle: "Meta de {month}",
      goalAmount: "Importe ({currency})",
      goalHint: "Déjalo en 0 para quitar la meta.",
      goalSave: "Guardar meta",
      goalRemove: "Quitar la meta",
      goalSaved: "Meta guardada",
      goalRemoved: "Meta quitada",
      goalErrors: { invalid: "Escribe un importe entre 0 y 10 000 000.", generic: "No se pudo guardar. Inténtalo de nuevo." },
      base: {
        line: "Sumado en {cur}",
        change: "Cambiar moneda",
        title: "Moneda base",
        body: "Los totales, la meta y el valor por hora real se mostrarán en la moneda que elijas, convertidos con el cambio del día de cada registro. Cada registro mantiene su moneda. Una meta definida en otra moneda deja de contar hasta que la vuelvas a definir.",
        label: "Sumar en",
        confirm: "Sumar en {cur}",
        cancel: "Cancelar",
        same: "Elige otra moneda.",
        saved: "Ahora sumado en {cur}",
        error: "No se pudo cambiar la moneda. Inténtalo de nuevo.",
      },
      goalPct: "{p} % de la meta",
      months: "Últimos meses",
      monthsChart: "Recibido en los últimos meses",
      monthsOne: "El gráfico de los últimos meses aparece a partir del 2.º mes con registros.",
      monthsSince: "Empezaste a registrar en {month}. Con 12 meses, el gráfico muestra el año.",
      hourlyTitle: "Cuánto ganas de verdad por hora",
      hourlyPlatforms: "Plataformas",
      hourlyMeta: "{h} este mes",
      hourlyRate: "tarifa {rate}",
      hourlyEmpty: "Registra horas por plataforma para ver tu valor real por hora.",
      emptyTitle: "Registra el primer ingreso",
      emptyBody: "Escribe lo que recibiste y las horas. Verás el mes, lo que falta por cobrar y tu valor real por hora.",
      emptyAdd: "Registrar ingreso",
      emptyPaste: "Pegar desde la hoja",
    },
    movements: {
      periodLabel: "Periodo",
      thisMonth: "{month}",
      lastMonth: "{month}",
      year: "{year}",
      otherMonth: "Otro mes…",
      otherMonthShort: "Mes…",
      typeLabel: "Tipo",
      types: { all: "Todos", paid: "Pagados", pending: "Pendientes", expense: "Gastos" },
      add: "Movimiento",
      more: "Más acciones",
      importCsv: "Importar CSV",
      paste: "Pegar de la hoja",
      exportCsv: "Exportar CSV",
      listLabel: "Movimientos",
      pendingCheck: "Revisar {n} pagos pendientes",
      pendingCheckOne: "Revisar 1 pago pendiente",
      pendingCheckMeta: "Compara con lo que pagó la plataforma",
      noFx: "sin cambio",
      noFxHint: "No entra en los totales: no había tipo de cambio para este día.",
      hoursMeta: "{h}",
      pending: "pendiente",
      locked: "en una revisión cerrada",
      categories: { fees: "Comisiones", equipment: "Equipo", internet: "Internet", software: "Software", other: "Otro gasto" },
      expense: "Gasto",
      income: "Ingreso",
      rowMenu: "Más acciones para {t}",
      edit: "Editar",
      duplicate: "Duplicar",
      markPaid: "Marcar como pagado",
      linkTo: "Enlazar con “{work}”",
      linked: "Enlazado con “{work}”",
      remove: "Eliminar",
      removed: "Movimiento eliminado",
      paidDone: "Marcado como pagado",
      paidMoved: "Marcado como pagado · pasó a hoy ({d})",
      paidMovedSee: "Ver",
      exportPeriod: "Exportar este periodo",
      exportAll: "Exportar todo",
      undoChanged: "Este movimiento cambió mientras tanto; ya no se puede deshacer.",
      undoNetwork: "Sin conexión. Inténtalo de nuevo.",
      emptyTitle: "Sin movimientos en {month}",
      emptyTitleYear: "Sin movimientos en {year}",
      emptyType: "Sin {type} en este periodo",
      emptyBody: "Registra lo que recibiste o gastaste y aparece aquí, por día.",
      showAll: "Ver todos",
      readOnly: "Tu plan puede ver y exportar, no modificar.",
      errors: {
        invalid: "No se pudo guardar. Revisa los campos.",
        not_found: "Este movimiento ya no existe.",
        closed: "Este movimiento está en una revisión cerrada. Reábrela para cambiarlo.",
        signed_out: "La sesión terminó. Entra de nuevo.",
        forbidden: "Tu plan no permite cambiar movimientos.",
        generic: "Algo salió mal. Inténtalo de nuevo.",
        date_future_paid: "Un importe pagado no puede quedar en el futuro.",
        date_too_far: "Elige una fecha en los próximos 12 meses.",
        date_too_old: "Elige una fecha de los últimos 10 años.",
      },
      form: {
        titleNew: "Nuevo movimiento",
        titleEdit: "Editar movimiento",
        titleCopy: "Duplicar movimiento",
        kind: "Tipo",
        date: "Fecha",
        amount: "Importe",
        currency: "Moneda",
        platform: "Plataforma o cliente",
        project: "Proyecto",
        category: "Categoría",
        hours: "Horas trabajadas",
        hoursHint: "Opcional",
        status: "Estado",
        statusPaid: "Pagado",
        statusPending: "Pendiente",
        work: "Trabajo",
        noWork: "Sin trabajo",
        save: "Guardar",
        cancel: "Cancelar",
        saved: "Movimiento guardado",
        created: "Movimiento añadido",
        amountInvalid: "Escribe un importe mayor que 0, por ejemplo 1.234,56.",
        hoursInvalid: "Escribe horas entre 0 y 1000, por ejemplo 12,5.",
        keepsNote: "La nota queda como estaba.",
        note: "Nota",
        noteHint: "Solo tú la ves. Guardada cifrada.",
      },
      csv: {
        title: "Importar de CSV",
        intro: "Exporta los pagos de la plataforma en CSV e indica las columnas. Hasta 2 000 filas; las repetidas se ignoran.",
        file: "Archivo CSV",
        fileHint: ".csv hasta 2 MB",
        kind: "Estas filas son",
        currency: "Moneda cuando el archivo no la tiene",
        map: "¿Qué columna es…?",
        columns: { date: "Fecha", amount: "Importe", currency: "Moneda", platform: "Plataforma", hours: "Horas", status: "Estado" },
        none: "— ninguna —",
        ready: "{n} filas listas",
        readyNone: "Aún ninguna fila tiene fecha e importe.",
        import: "Importar {n}",
        done: "{n} movimientos importados",
        doneNone: "Nada nuevo que importar: estas filas ya están aquí.",
        fileError: "No se pudo leer este archivo.",
        decimal: "Separador decimal del archivo",
        decimalComma: "Coma (1.500,50)",
        decimalDot: "Punto (1,500.50)",
        sample: "Primeras filas",
        rejectedTitle: "Quedan fuera",
        rejectedMore: "+{n} filas",
        reasons: { date: "fila {l}: sin fecha o fecha imposible", amount: "fila {l}: sin importe o importe ilegible", negative: "fila {l}: importe negativo (¿reembolso?) en un archivo de ingresos", date_future_paid: "fila {l}: pagado en el futuro", date_too_far: "fila {l}: más de 12 meses en adelante", date_too_old: "fila {l}: hace más de 10 años" },
        skipped: "{n} filas quedaron fuera en las comprobaciones",
      },
    },
  },
};

export const MONEY_TABS: MoneyTab[] = ["summary", "movements", "platforms"];

/** `?tab=` → a known tab (summary by default). */
export function moneyTab(raw: string | string[] | undefined | null): MoneyTab {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "movements" || v === "platforms" ? v : "summary";
}
