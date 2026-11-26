import type { AppLocale } from "./copy";

/** Finance copy (APP-221…224). Parity tested in copy.test.ts. A record, not accounting or tax advice. */
type C = {
  title: string;
  totalLine: string;
  month: string;
  export: string;
  addIncome: string;
  addExpense: string;
  importCsv: string;
  baseCurrency: string;
  balances: { caption: string; platforms: string };
  tx: { title: string; sub: string; paid: string; pending: string; expenses: string; empty: string; markPaid: string; remove: string; removeConfirm: string; hours: string; noRate: string };
  goal: { title: string; edit: string; none: string; text: string; pace: string; save: string; amount: string; done: string; onTrack: string; behind: string };
  fx: { title: string; source: string };
  hourly: { title: string; none: string };
  split: { title: string; paid: string; pending: string; total: string };
  reports: { title: string; sub: string; income: string; expenses: string; net: string; monthCol: string };
  form: { title: string; titleExpense: string; date: string; amount: string; currency: string; platform: string; project: string; category: string; categories: Record<"fees" | "equipment" | "internet" | "software" | "other", string>; hours: string; status: string; note: string; noteHint: string; save: string; cancel: string; amountInvalid: string; hoursInvalid: string };
  csv: { title: string; intro: string; choose: string; map: string; columns: Record<"date" | "amount" | "currency" | "platform" | "hours" | "status", string>; none: string; preview: string; import: string; done: string; kind: string; defaultCurrency: string };
  disclaimer: string;
  saved: string;
  errors: Record<"signed_out" | "forbidden" | "not_found" | "invalid" | "rate_limited" | "date_future_paid" | "date_too_far" | "date_too_old", string>;
  locked: { title: string; body: string };
  readOnly: string;
};

export const FINANCE_COPY: Record<AppLocale, C> = {
  en: {
    title: "Finance",
    totalLine: "Received in {month}: {paid} · pending: {pending}",
    month: "Month",
    export: "Export CSV",
    addIncome: "Income",
    addExpense: "Expense",
    importCsv: "Import CSV",
    baseCurrency: "Add up in",
    balances: { caption: "{cur} · {n} platforms", platforms: "platforms" },
    tx: { title: "Transactions", sub: "Converted at the rate of each entry's day", paid: "Paid", pending: "Pending", expenses: "Expenses", empty: "Nothing here this month.", markPaid: "Mark as paid", remove: "Delete", removeConfirm: "Delete this entry?", hours: "{h} h", noRate: "No exchange rate for this day: left out of the totals." },
    goal: { title: "Goal for {month}", edit: "Edit", none: "No goal set for this month.", text: "You made {done} of {goal}.", pace: "At your current pace you reach about {proj}.", save: "Save goal", amount: "Monthly goal", done: "Goal reached this month.", onTrack: "You are on track for your goal.", behind: "{left} to go: about {perDay} a day for the {days} days left." },
    fx: { title: "Exchange rate", source: "ECB · {date}" },
    hourly: { title: "Real hourly rate", none: "Add hours to your income to see it." },
    split: { title: "Paid vs pending", paid: "Paid", pending: "Pending", total: "this month" },
    reports: { title: "Last 12 months", sub: "Paid income, expenses and the difference", income: "Income", expenses: "Expenses", net: "Difference", monthCol: "Month" },
    form: { title: "New income", titleExpense: "New expense", date: "Date", amount: "Amount", currency: "Currency", platform: "Platform or client", project: "Project", category: "Category", categories: { fees: "Fees", equipment: "Equipment", internet: "Internet", software: "Software", other: "Other" }, hours: "Hours worked", status: "Status", note: "Note", noteHint: "Only you see it. Stored encrypted.", save: "Save", cancel: "Cancel", amountInvalid: "Write an amount above 0, e.g. 1,234.56 or 1.234,56.", hoursInvalid: "Write hours between 0 and 2000, e.g. 12,5." },
    csv: { title: "Import from CSV", intro: "Export your payments from the platform as CSV, then match the columns. Up to 2 000 rows; repeated rows are skipped.", choose: "Choose CSV file", map: "Which column is…", columns: { date: "Date", amount: "Amount", currency: "Currency", platform: "Platform", hours: "Hours", status: "Status" }, none: "— none —", preview: "{n} rows ready", import: "Import", done: "{n} entries imported", kind: "These rows are", defaultCurrency: "Currency when the file has none" },
    disclaimer: "This is a personal record. It is not accounting or tax advice; for taxes, talk to a certified accountant.",
    saved: "Saved",
    errors: { signed_out: "Sign in again.", forbidden: "This needs SOJI Pro.", not_found: "That entry no longer exists.", invalid: "Check the fields and try again.", rate_limited: "Too many imports. Try again later.", date_future_paid: "A paid entry can't be in the future. Mark it as pending or pick today or earlier.", date_too_far: "A pending payment can be at most a year ahead.", date_too_old: "Pick a date in the last 10 years." },
    locked: { title: "Keep track of what you earn", body: "Income per platform and currency, real hourly rate, expenses and a monthly goal." },
    readOnly: "Read-only: you can still see and export your records. Renew to add new ones.",
  },
  pt: {
    title: "Finanças",
    totalLine: "Recebido em {month}: {paid} · pendente: {pending}",
    month: "Mês",
    export: "Exportar CSV",
    addIncome: "Ganho",
    addExpense: "Despesa",
    importCsv: "Importar CSV",
    baseCurrency: "Somar em",
    balances: { caption: "{cur} · {n} plataformas", platforms: "plataformas" },
    tx: { title: "Movimentos", sub: "Convertidos à taxa do dia de cada registo", paid: "Pagos", pending: "Pendentes", expenses: "Despesas", empty: "Nada aqui este mês.", markPaid: "Marcar como pago", remove: "Apagar", removeConfirm: "Apagar este registo?", hours: "{h} h", noRate: "Sem câmbio para este dia: fica fora dos totais." },
    goal: { title: "Meta de {month}", edit: "Editar", none: "Sem meta para este mês.", text: "Fizeste {done} de {goal}.", pace: "Ao teu ritmo atual chegas a cerca de {proj}.", save: "Guardar meta", amount: "Meta mensal", done: "Meta deste mês atingida.", onTrack: "Estás no caminho da meta.", behind: "Faltam {left}: cerca de {perDay} por dia nos {days} dias que restam." },
    fx: { title: "Câmbio", source: "BCE · {date}" },
    hourly: { title: "€/hora real", none: "Junta as horas aos ganhos para veres isto." },
    split: { title: "Pago vs pendente", paid: "Pago", pending: "Pendente", total: "no mês" },
    reports: { title: "Últimos 12 meses", sub: "Ganhos pagos, despesas e a diferença", income: "Ganhos", expenses: "Despesas", net: "Diferença", monthCol: "Mês" },
    form: { title: "Novo ganho", titleExpense: "Nova despesa", date: "Data", amount: "Valor", currency: "Moeda", platform: "Plataforma ou cliente", project: "Projeto", category: "Categoria", categories: { fees: "Taxas", equipment: "Equipamento", internet: "Internet", software: "Software", other: "Outra" }, hours: "Horas trabalhadas", status: "Estado", note: "Nota", noteHint: "Só tu vês. Guardada cifrada.", save: "Guardar", cancel: "Cancelar", amountInvalid: "Escreve um valor acima de 0, por exemplo 1.234,56 ou 1,234.56.", hoursInvalid: "Escreve horas entre 0 e 2000, por exemplo 12,5." },
    csv: { title: "Importar de CSV", intro: "Exporta os pagamentos da plataforma em CSV e liga as colunas. Até 2 000 linhas; linhas repetidas são ignoradas.", choose: "Escolher ficheiro CSV", map: "Que coluna é…", columns: { date: "Data", amount: "Valor", currency: "Moeda", platform: "Plataforma", hours: "Horas", status: "Estado" }, none: "— nenhuma —", preview: "{n} linhas prontas", import: "Importar", done: "{n} registos importados", kind: "Estas linhas são", defaultCurrency: "Moeda quando o ficheiro não tem" },
    disclaimer: "Isto é um registo pessoal. Não é contabilidade nem aconselhamento fiscal; para impostos, fala com um contabilista certificado.",
    saved: "Guardado",
    errors: { signed_out: "Entra outra vez.", forbidden: "Isto precisa do SOJI Pro.", not_found: "Esse registo já não existe.", invalid: "Verifica os campos e tenta outra vez.", rate_limited: "Demasiadas importações. Tenta mais tarde.", date_future_paid: "Um registo pago não pode ter data futura. Marca-o como pendente ou escolhe hoje ou antes.", date_too_far: "Um pagamento pendente pode ser no máximo daqui a um ano.", date_too_old: "Escolhe uma data dos últimos 10 anos." },
    locked: { title: "Acompanha o que ganhas", body: "Ganhos por plataforma e moeda, €/hora real, despesas e uma meta mensal." },
    readOnly: "Só leitura: continuas a ver e a exportar os registos. Renova para juntar novos.",
  },
  es: {
    title: "Finanzas",
    totalLine: "Cobrado en {month}: {paid} · pendiente: {pending}",
    month: "Mes",
    export: "Exportar CSV",
    addIncome: "Ingreso",
    addExpense: "Gasto",
    importCsv: "Importar CSV",
    baseCurrency: "Sumar en",
    balances: { caption: "{cur} · {n} plataformas", platforms: "plataformas" },
    tx: { title: "Movimientos", sub: "Convertidos al tipo del día de cada registro", paid: "Cobrados", pending: "Pendientes", expenses: "Gastos", empty: "Nada aquí este mes.", markPaid: "Marcar como cobrado", remove: "Eliminar", removeConfirm: "¿Eliminar este registro?", hours: "{h} h", noRate: "Sin tipo de cambio para este día: queda fuera de los totales." },
    goal: { title: "Meta de {month}", edit: "Editar", none: "Sin meta para este mes.", text: "Llevas {done} de {goal}.", pace: "A tu ritmo actual llegas a unos {proj}.", save: "Guardar meta", amount: "Meta mensual", done: "Meta de este mes alcanzada.", onTrack: "Vas camino de tu meta.", behind: "Faltan {left}: unos {perDay} al día en los {days} días que quedan." },
    fx: { title: "Tipo de cambio", source: "BCE · {date}" },
    hourly: { title: "€/hora real", none: "Añade las horas a tus ingresos para verlo." },
    split: { title: "Cobrado vs pendiente", paid: "Cobrado", pending: "Pendiente", total: "en el mes" },
    reports: { title: "Últimos 12 meses", sub: "Ingresos cobrados, gastos y la diferencia", income: "Ingresos", expenses: "Gastos", net: "Diferencia", monthCol: "Mes" },
    form: { title: "Nuevo ingreso", titleExpense: "Nuevo gasto", date: "Fecha", amount: "Importe", currency: "Moneda", platform: "Plataforma o cliente", project: "Proyecto", category: "Categoría", categories: { fees: "Comisiones", equipment: "Equipo", internet: "Internet", software: "Software", other: "Otra" }, hours: "Horas trabajadas", status: "Estado", note: "Nota", noteHint: "Solo tú la ves. Guardada cifrada.", save: "Guardar", cancel: "Cancelar", amountInvalid: "Escribe un importe mayor que 0, por ejemplo 1.234,56 o 1,234.56.", hoursInvalid: "Escribe horas entre 0 y 2000, por ejemplo 12,5." },
    csv: { title: "Importar desde CSV", intro: "Exporta los pagos de la plataforma en CSV y une las columnas. Hasta 2 000 filas; las repetidas se ignoran.", choose: "Elegir archivo CSV", map: "Qué columna es…", columns: { date: "Fecha", amount: "Importe", currency: "Moneda", platform: "Plataforma", hours: "Horas", status: "Estado" }, none: "— ninguna —", preview: "{n} filas listas", import: "Importar", done: "{n} registros importados", kind: "Estas filas son", defaultCurrency: "Moneda cuando el archivo no la tiene" },
    disclaimer: "Esto es un registro personal. No es contabilidad ni asesoramiento fiscal; para impuestos, habla con un asesor certificado.",
    saved: "Guardado",
    errors: { signed_out: "Vuelve a entrar.", forbidden: "Esto necesita SOJI Pro.", not_found: "Ese registro ya no existe.", invalid: "Revisa los campos e inténtalo de nuevo.", rate_limited: "Demasiadas importaciones. Inténtalo más tarde.", date_future_paid: "Un registro pagado no puede tener fecha futura. Márcalo como pendiente o elige hoy o antes.", date_too_far: "Un pago pendiente puede ser como mucho dentro de un año.", date_too_old: "Elige una fecha de los últimos 10 años." },
    locked: { title: "Controla lo que ganas", body: "Ingresos por plataforma y moneda, €/hora real, gastos y una meta mensual." },
    readOnly: "Solo lectura: puedes seguir viendo y exportando tus registros. Renueva para añadir nuevos.",
  },
};
