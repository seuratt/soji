import type { AppLocale } from "./copy";

/** Monthly reconciliation page (/app/finance/statement) and the sheet paste card (also on /app/preview). */
type Copy = {
  title: string;
  intro: string;
  finance: string;
  platform: string;
  currency: string;
  period: string;
  review: string;
  open: string;
  closed: string;
  expected: string;
  received: string;
  difference: string;
  explained: string;
  outstanding: string;
  periods: string;
  noPeriods: string;
  execution: string;
  totalTime: string;
  coverage: string;
  linked: string;
  existing: string;
  cash: string;
  otherCurrency: string;
  confirmedExplained: string;
  explanation: string;
  save: string;
  unassigned: string;
  associate: string;
  reminder: string;
  createReminder: string;
  reopen: string;
  close: string;
  history: string;
  hClose: string;
  hReopen: string;
  hAdjust: string;
  paste: {
    title: string;
    subtitle: string;
    sheet: string;
    preview: string;
    limits: string;
    date: string;
    type: string;
    value: string;
    include: string;
    monthHint: string;
    order: string;
    choose: string;
    mdy: string;
    dmy: string;
    twoDigit: string;
    merge: string;
    fix: string;
    cancel: string;
    confirm: string;
    added: string;
    failed: string;
    readOnly: string;
    register: string;
    tryIt: string;
    skipped: string;
  };
};

export const STATEMENT_COPY: Record<AppLocale, Copy> = {
  en: {
    title: "Monthly reconciliation",
    intro: "Compare what each platform should pay for a work month with what you received, and close the month when it matches.",
    finance: "Finance",
    platform: "Platform",
    currency: "Currency",
    period: "Work month",
    review: "Review",
    open: "Open",
    closed: "Closed",
    expected: "Expected",
    received: "Received",
    difference: "Difference",
    explained: "Explained",
    outstanding: "Outstanding",
    periods: "Reconciled months",
    noPeriods: "No months reviewed yet. Pick a platform and month above.",
    execution: "Execution",
    totalTime: "Total time",
    coverage: "Incomplete hour coverage",
    linked: "Associated hours and receipts",
    existing: "Existing entry",
    cash: "Cash in month",
    otherCurrency: "Other currencies present. Review each currency separately.",
    confirmedExplained: "Amount I confirm as explained",
    explanation: "Explanation of difference",
    save: "Save",
    unassigned: "Payments without a work month",
    associate: "Associate",
    reminder: "Reminder date",
    createReminder: "Create reminder",
    reopen: "Reopen period",
    close: "Confirm close",
    history: "History",
    hClose: "Close",
    hReopen: "Reopen",
    hAdjust: "Adjustment",
    paste: {
      title: "Paste hours and payments",
      subtitle: "Copy the rows from Excel or Google Sheets, headers included.",
      sheet: "Rows from your sheet",
      preview: "Preview",
      limits: "Paste headers and 1–500 rows.",
      date: "Date",
      type: "Type",
      value: "Value",
      include: "Include",
      monthHint: "Confirm the work month from the dates. Use YYYY-MM-DD and execution, qualification or payment.",
      order: "Sheet date order",
      choose: "Choose",
      mdy: "Month / day / year",
      dmy: "Day / month / year",
      twoDigit: "Two-digit years are read as 20xx. Review the converted dates before saving.",
      merge: "On confirmation, existing hours with the same platform, date and duration receive your selected type and currency.",
      fix: "Review",
      cancel: "Cancel",
      confirm: "Confirm import",
      added: "Rows added",
      failed: "Check the rows and whether the period is open.",
      readOnly: "Account is read-only.",
      register: "Create an account and paste again to save",
      tryIt: "Try it with my timesheet",
      skipped: "{n} rows skipped (date in the future or more than 10 years ago)",
    },
  },
  pt: {
    title: "Conferência mensal",
    intro: "Compara o que cada plataforma devia pagar por um mês de trabalho com o que recebeste e fecha o mês quando bater certo.",
    finance: "Finanças",
    platform: "Plataforma",
    currency: "Moeda",
    period: "Mês de trabalho",
    review: "Conferir",
    open: "Aberto",
    closed: "Fechado",
    expected: "Esperado",
    received: "Recebido",
    difference: "Diferença",
    explained: "Explicado",
    outstanding: "Em aberto",
    periods: "Meses conferidos",
    noPeriods: "Ainda não conferiste nenhum mês. Escolhe a plataforma e o mês acima.",
    execution: "Execução",
    totalTime: "Tempo total",
    coverage: "Cobertura de horas incompleta",
    linked: "Horas e recebimentos associados",
    existing: "Registo anterior",
    cash: "Caixa no mês",
    otherCurrency: "Há recebimentos noutra moeda. Confere cada moeda em separado.",
    confirmedExplained: "Valor que confirmo como explicado",
    explanation: "Explicação da diferença",
    save: "Guardar",
    unassigned: "Pagamentos sem mês de trabalho",
    associate: "Associar",
    reminder: "Data do lembrete",
    createReminder: "Criar lembrete",
    reopen: "Reabrir período",
    close: "Confirmar fecho",
    history: "Histórico",
    hClose: "Fecho",
    hReopen: "Reabertura",
    hAdjust: "Explicação",
    paste: {
      title: "Colar folha de horas e pagamentos",
      subtitle: "Copia as linhas do Excel ou do Google Sheets, com os cabeçalhos.",
      sheet: "Linhas da tua folha",
      preview: "Pré-visualizar",
      limits: "Cola os cabeçalhos e 1 a 500 linhas.",
      date: "Data",
      type: "Tipo",
      value: "Valor",
      include: "Incluir",
      monthHint: "Confirma o mês pelas datas de trabalho. Usa AAAA-MM-DD e execution, qualification ou payment.",
      order: "Ordem das datas na folha",
      choose: "Escolher",
      mdy: "Mês / dia / ano",
      dmy: "Dia / mês / ano",
      twoDigit: "Um ano com dois dígitos é lido como 20xx. Confere as datas convertidas antes de guardar.",
      merge: "Ao confirmar, horas já registadas com a mesma plataforma, data e duração recebem o tipo e a moeda que escolheste.",
      fix: "Rever",
      cancel: "Cancelar",
      confirm: "Confirmar importação",
      added: "Linhas adicionadas",
      failed: "Revê os dados e confirma se o período está aberto.",
      readOnly: "Conta em modo de leitura.",
      register: "Criar conta e voltar a colar para guardar",
      tryIt: "Experimentar com a minha folha de horas",
      skipped: "{n} linhas ignoradas (data no futuro ou com mais de 10 anos)",
    },
  },
  es: {
    title: "Conciliación mensual",
    intro: "Compara lo que cada plataforma debería pagar por un mes de trabajo con lo que recibiste y cierra el mes cuando cuadre.",
    finance: "Finanzas",
    platform: "Plataforma",
    currency: "Moneda",
    period: "Mes de trabajo",
    review: "Revisar",
    open: "Abierto",
    closed: "Cerrado",
    expected: "Esperado",
    received: "Recibido",
    difference: "Diferencia",
    explained: "Explicado",
    outstanding: "Pendiente",
    periods: "Meses conciliados",
    noPeriods: "Aún no has revisado ningún mes. Elige la plataforma y el mes arriba.",
    execution: "Ejecución",
    totalTime: "Tiempo total",
    coverage: "Cobertura de horas incompleta",
    linked: "Horas y cobros asociados",
    existing: "Registro anterior",
    cash: "Caja del mes",
    otherCurrency: "Hay cobros en otra moneda. Revisa cada moneda por separado.",
    confirmedExplained: "Importe que confirmo como explicado",
    explanation: "Explicación de la diferencia",
    save: "Guardar",
    unassigned: "Pagos sin mes de trabajo",
    associate: "Asociar",
    reminder: "Fecha del recordatorio",
    createReminder: "Crear recordatorio",
    reopen: "Reabrir período",
    close: "Confirmar cierre",
    history: "Historial",
    hClose: "Cierre",
    hReopen: "Reapertura",
    hAdjust: "Explicación",
    paste: {
      title: "Pegar horas y pagos",
      subtitle: "Copia las filas de Excel o Google Sheets, con las cabeceras.",
      sheet: "Filas de tu hoja",
      preview: "Vista previa",
      limits: "Pega las cabeceras y de 1 a 500 filas.",
      date: "Fecha",
      type: "Tipo",
      value: "Valor",
      include: "Incluir",
      monthHint: "Confirma el mes por las fechas. Usa AAAA-MM-DD y execution, qualification o payment.",
      order: "Orden de fechas en la hoja",
      choose: "Elegir",
      mdy: "Mes / día / año",
      dmy: "Día / mes / año",
      twoDigit: "Un año de dos cifras se lee como 20xx. Revisa las fechas convertidas antes de guardar.",
      merge: "Al confirmar, las horas registradas con la misma plataforma, fecha y duración reciben el tipo y la moneda elegidos.",
      fix: "Revisar",
      cancel: "Cancelar",
      confirm: "Confirmar importación",
      added: "Filas añadidas",
      failed: "Revisa las filas y si el período está abierto.",
      readOnly: "Cuenta en modo de lectura.",
      register: "Crear una cuenta y volver a pegar para guardar",
      tryIt: "Probar con mi hoja de horas",
      skipped: "{n} filas ignoradas (fecha en el futuro o de hace más de 10 años)",
    },
  },
};
