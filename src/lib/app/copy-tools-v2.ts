import type { AppLocale } from "./copy";

/**
 * Copy for the v2 Dinheiro tool pages (APP-532 part B): only the words the v1 copies do not have. Each page keeps its own
 * copy (VAULT_COPY, REPORT_COPY, YEAR_COPY, CALC_COPY, STATEMENT_COPY, the payout tool copy).
 */
export type ToolsV2Copy = {
  /** One upsell for a paid tool on the free plan (R4, APP-523). */
  locked: { trial: string; plan: string };
  vault: {
    newTitle: string;
    editTitle: string;
    total: string;
    deleted: string;
    activated: string;
    suggestionNone: string;
    lineName: string;
    linePercent: string;
    removeLine: string;
    profileActions: string;
    lines: string;
    restoredInactive: string;
    errName: string;
    errLineName: string;
    errPercent: string;
    errTotal: string;
  };
  report: { monthsChart: string; more: string; yearNav: string; perHourLabel: string };
  year: { preview: string };
  calc: {
    tabsLabel: string;
    ranges: { d7: string; d30: string; d90: string };
    rangeLabel: string;
    chart: string;
    simActions: string;
    simDeleted: string;
    best: string;
    payField: string;
    job: string;
  };
  payouts: { results: string; first: string };
  statement: {
    reviewTitle: string;
    summaryLabel: string;
    linkedCount: string;
    closeHint: string;
    cashTotal: string;
    pasteMap: string;
    pasteRows: string;
    pasteRow: string;
    hours: string;
    reasons: Record<"date_future_paid" | "date_too_far" | "date_too_old" | "date_future", string>;
    noneSelected: string;
    fixRows: string;
    pasteFirst: string;
  };
  /** InfoTip texts (04/12) for the genuinely ambiguous fields of the other Dinheiro tools. `label` names the ⓘ button. */
  help: { label: string; vaultYearly: string; stExpected: string; stExplained: string };
};

const en: ToolsV2Copy = {
  locked: { trial: "Try 7 days free", plan: "See Pro" },
  vault: {
    newTitle: "New set of percentages",
    editTitle: "Edit set",
    total: "Total {pct}",
    deleted: "Set deleted",
    activated: "Now in use",
    suggestionNone: "No suggestion for this country yet. Add your own lines.",
    lineName: "Line {n}",
    linePercent: "Percentage of line {n}",
    removeLine: "Remove line {n}",
    profileActions: "Actions for {name}",
    lines: "Lines",
    restoredInactive: "Restored as inactive (another set is in use).",
    errName: "Give the set a name.",
    errLineName: "Name this line.",
    errPercent: "A percentage from 0 to 100.",
    errTotal: "The lines add up to more than 100%.",
  },
  report: { monthsChart: "Paid income per month", more: "More", yearNav: "Year", perHourLabel: "{v} real per hour" },
  year: { preview: "Your year card" },
  calc: {
    tabsLabel: "Calculator",
    ranges: { d7: "7 days", d30: "30 days", d90: "90 days" },
    rangeLabel: "Period",
    chart: "1 {base} in {quote}, last {days}: from {first} to {last}",
    simActions: "Actions for {name}",
    simDeleted: "Simulation deleted",
    best: "Best",
    payField: "Field",
    job: "Job {n}",
  },
  payouts: { results: "What you keep, cheapest first", first: "Cheapest" },
  statement: {
    reviewTitle: "Check a month",
    summaryLabel: "Month summary",
    linkedCount: "{n} linked",
    closeHint: "When the numbers match, close the month. You can reopen it later.",
    cashTotal: "Total",
    pasteMap: "Which column is which",
    pasteRows: "Rows to import",
    pasteRow: "Row {n}",
    hours: "{h} h",
    reasons: { date_future_paid: "Payment dated in the future", date_too_far: "Date too far ahead", date_too_old: "More than 10 years ago", date_future: "Hours dated in the future" },
    noneSelected: "Tick at least one row.",
    fixRows: "Fix or untick the rows marked for review.",
    pasteFirst: "Paste the rows of your sheet first.",
  },
  help: {
    label: "What it means: {label}",
    vaultYearly: "How much you expect to bill in a year, before tax, in that country's currency. It is only used to suggest the percentages, because tax grows with income. Example: 30000.",
    stExpected: "The total this platform should pay you for this work month, in this currency (for example, 40 hours × 12 = 480). We compare it with what you received to get the difference.",
    stExplained: "The part of the difference you can already account for, like a rejected task or a payment that arrives next month. Example: expected 500, received 450, you can explain 30: type 30 and 20 stays open. Write the reason below.",
  },
};

const pt: ToolsV2Copy = {
  locked: { trial: "Experimentar 7 dias grátis", plan: "Ver o Pro" },
  vault: {
    newTitle: "Novo conjunto de percentagens",
    editTitle: "Editar conjunto",
    total: "Total {pct}",
    deleted: "Conjunto apagado",
    activated: "Passou a ser o ativo",
    suggestionNone: "Ainda não há sugestão para este país. Junta as tuas linhas.",
    lineName: "Linha {n}",
    linePercent: "Percentagem da linha {n}",
    removeLine: "Tirar a linha {n}",
    profileActions: "Ações de {name}",
    lines: "Linhas",
    restoredInactive: "Reposto como inativo (outro conjunto está em uso).",
    errName: "Dá um nome ao conjunto.",
    errLineName: "Dá um nome a esta linha.",
    errPercent: "Uma percentagem de 0 a 100.",
    errTotal: "As linhas somam mais de 100%.",
  },
  report: { monthsChart: "Rendimento recebido por mês", more: "Mais", yearNav: "Ano", perHourLabel: "{v} por hora real" },
  year: { preview: "O cartão do teu ano" },
  calc: {
    tabsLabel: "Calculadora",
    ranges: { d7: "7 dias", d30: "30 dias", d90: "90 dias" },
    rangeLabel: "Período",
    chart: "1 {base} em {quote}, últimos {days}: de {first} para {last}",
    simActions: "Ações de {name}",
    simDeleted: "Simulação apagada",
    best: "Melhor",
    payField: "Área",
    job: "Vaga {n}",
  },
  payouts: { results: "O que te fica, do mais barato para o mais caro", first: "Mais barato" },
  statement: {
    reviewTitle: "Conferir um mês",
    summaryLabel: "Resumo do mês",
    linkedCount: "{n} associados",
    closeHint: "Quando os números baterem certo, fecha o mês. Podes reabri-lo depois.",
    cashTotal: "Total",
    pasteMap: "Que coluna é qual",
    pasteRows: "Linhas a importar",
    pasteRow: "Linha {n}",
    hours: "{h} h",
    reasons: { date_future_paid: "Pagamento com data no futuro", date_too_far: "Data demasiado à frente", date_too_old: "Há mais de 10 anos", date_future: "Horas com data no futuro" },
    noneSelected: "Marca pelo menos uma linha.",
    fixRows: "Corrige ou desmarca as linhas assinaladas.",
    pasteFirst: "Cola primeiro as linhas da tua folha.",
  },
  help: {
    label: "O que é: {label}",
    vaultYearly: "Quanto contas faturar num ano, antes de impostos, na moeda desse país. Serve só para sugerir as percentagens, porque os impostos sobem com o rendimento. Ex.: 30000.",
    stExpected: "O total que esta plataforma te devia pagar por este mês de trabalho, nesta moeda (por exemplo, 40 horas × 12 = 480). Comparamos com o que recebeste para dar a diferença.",
    stExplained: "A parte da diferença que já sabes justificar, como uma tarefa recusada ou um pagamento que só chega no mês seguinte. Ex.: esperavas 500, recebeste 450 e sabes explicar 30: escreve 30 e ficam 20 em aberto. Escreve o motivo abaixo.",
  },
};

const es: ToolsV2Copy = {
  locked: { trial: "Probar 7 días gratis", plan: "Ver Pro" },
  vault: {
    newTitle: "Nuevo conjunto de porcentajes",
    editTitle: "Editar conjunto",
    total: "Total {pct}",
    deleted: "Conjunto borrado",
    activated: "Ahora es el activo",
    suggestionNone: "Aún no hay sugerencia para este país. Añade tus líneas.",
    lineName: "Línea {n}",
    linePercent: "Porcentaje de la línea {n}",
    removeLine: "Quitar la línea {n}",
    profileActions: "Acciones de {name}",
    lines: "Líneas",
    restoredInactive: "Restaurado como inactivo (otro conjunto está en uso).",
    errName: "Ponle un nombre al conjunto.",
    errLineName: "Ponle un nombre a esta línea.",
    errPercent: "Un porcentaje de 0 a 100.",
    errTotal: "Las líneas suman más del 100%.",
  },
  report: { monthsChart: "Ingresos cobrados por mes", more: "Más", yearNav: "Año", perHourLabel: "{v} real por hora" },
  year: { preview: "La tarjeta de tu año" },
  calc: {
    tabsLabel: "Calculadora",
    ranges: { d7: "7 días", d30: "30 días", d90: "90 días" },
    rangeLabel: "Período",
    chart: "1 {base} en {quote}, últimos {days}: de {first} a {last}",
    simActions: "Acciones de {name}",
    simDeleted: "Simulación borrada",
    best: "Mejor",
    payField: "Área",
    job: "Oferta {n}",
  },
  payouts: { results: "Lo que te queda, de la más barata a la más cara", first: "La más barata" },
  statement: {
    reviewTitle: "Revisar un mes",
    summaryLabel: "Resumen del mes",
    linkedCount: "{n} asociados",
    closeHint: "Cuando los números cuadren, cierra el mes. Puedes reabrirlo después.",
    cashTotal: "Total",
    pasteMap: "Qué columna es cuál",
    pasteRows: "Filas a importar",
    pasteRow: "Fila {n}",
    hours: "{h} h",
    reasons: { date_future_paid: "Pago con fecha en el futuro", date_too_far: "Fecha demasiado adelante", date_too_old: "Hace más de 10 años", date_future: "Horas con fecha en el futuro" },
    noneSelected: "Marca al menos una fila.",
    fixRows: "Corrige o desmarca las filas señaladas.",
    pasteFirst: "Pega primero las filas de tu hoja.",
  },
  help: {
    label: "Qué es: {label}",
    vaultYearly: "Cuánto esperas facturar en un año, antes de impuestos, en la moneda de ese país. Solo sirve para sugerir los porcentajes, porque los impuestos suben con los ingresos. Ej.: 30000.",
    stExpected: "El total que esta plataforma debería pagarte por este mes de trabajo, en esta moneda (por ejemplo, 40 horas × 12 = 480). Lo comparamos con lo que recibiste para obtener la diferencia.",
    stExplained: "La parte de la diferencia que ya sabes justificar, como una tarea rechazada o un pago que llega el mes siguiente. Ej.: esperabas 500, recibiste 450 y sabes explicar 30: escribe 30 y quedan 20 pendientes. Escribe el motivo abajo.",
  },
};

export const TOOLS_V2_COPY: Record<AppLocale, ToolsV2Copy> = { en, pt, es };

/** "{n} associados" → "3 associados". */
export const fillCopy = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`));
