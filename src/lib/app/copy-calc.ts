import type { AppLocale } from "./copy";

/** Calculator copy (APP-090…093). Parity tested in copy.test.ts. No promises, no tax advice. */
type C = {
  title: string;
  intro: string;
  tabs: { target: string; compare: string; fx: string };
  disclaimer: string;
  range: string;
  fixFields: string;
  target: { net: string; currency: string; hours: string; vacation: string; expenses: string; fee: string; country: string; noCountry: string; result: string; perHour: string; perYear: string; tax: string; fees: string; costs: string; notModelled: string; inUsd: string };
  compare: { add: string; label: string; rate: string; currency: string; hours: string; fee: string; base: string; perHour: string; perMonth: string; best: string; unknown: string; remove: string; job: string };
  fx: { amount: string; from: string; to: string; fee: string; fixed: string; received: string; rate: string; source: string; noData: string; swap: string };
  pay: { title: string; field: string; overall: string; median: string; range: string; roles: string; updated: string; none: string };
  saved: { title: string; save: string; name: string; empty: string; limit: string; load: string; remove: string; done: string };
};

export const CALC_COPY: Record<AppLocale, C> = {
  en: {
    title: "Calculator",
    intro: "Work out the hourly rate you need, compare offers and convert what you are paid.",
    tabs: { target: "Target rate", compare: "Compare jobs", fx: "Currency & fees" },
    disclaimer: "Estimates only. This is not tax or financial advice; for your taxes, talk to a certified accountant.",
    range: "Between {min} and {max}.",
    fixFields: "Fix the highlighted fields to see your minimum rate.",
    target: { net: "Take-home you want per month", currency: "Currency", hours: "Hours per week", vacation: "Weeks off per year", expenses: "Monthly costs", fee: "Payment fee (%)", country: "Country for the tax estimate", noCountry: "No tax estimate", result: "Minimum rate", perHour: "per hour", perYear: "Gross per year", tax: "Estimated tax and contributions", fees: "Payment fees", costs: "Costs", notModelled: "No tax estimate for this country: the result covers fees and costs only.", inUsd: "≈ {usd} per hour" },
    compare: { add: "Add job", label: "Name", rate: "Hourly rate", currency: "Currency", hours: "Hours / week", fee: "Fee (%)", base: "Compare in", perHour: "Net per hour", perMonth: "Net per month", best: "Best", unknown: "Currency not available", remove: "Remove", job: "Job {n}" },
    fx: { amount: "Amount", from: "From", to: "To", fee: "Transfer fee (%)", fixed: "Fixed fee", received: "You receive about", rate: "Rate", source: "European Central Bank reference rate of {date}", noData: "Rates are not available right now.", swap: "Swap currencies" },
    pay: { title: "Pay Index", field: "Field", overall: "All fields", median: "Median", range: "Middle half", roles: "{n} roles with pay shown", updated: "Updated {date}", none: "Not enough roles with pay shown yet." },
    saved: { title: "Saved simulations", save: "Save simulation", name: "Name", empty: "Nothing saved yet.", limit: "The free plan keeps up to 5 simulations.", load: "Open", remove: "Delete", done: "Saved" },
  },
  pt: {
    title: "Calculadora",
    intro: "Calcula a tarifa por hora de que precisas, compara propostas e converte o que recebes.",
    tabs: { target: "Tarifa alvo", compare: "Comparar vagas", fx: "Moeda e taxas" },
    disclaimer: "Apenas estimativas. Isto não é aconselhamento fiscal nem financeiro; para impostos, fala com um contabilista certificado.",
    range: "Entre {min} e {max}.",
    fixFields: "Corrige os campos assinalados para veres a tua tarifa mínima.",
    target: { net: "Quanto queres receber por mês (líquido)", currency: "Moeda", hours: "Horas por semana", vacation: "Semanas de férias por ano", expenses: "Custos mensais", fee: "Taxa de pagamento (%)", country: "País para a estimativa de impostos", noCountry: "Sem estimativa de impostos", result: "Tarifa mínima", perHour: "por hora", perYear: "Bruto por ano", tax: "Impostos e contribuições estimados", fees: "Taxas de pagamento", costs: "Custos", notModelled: "Sem estimativa de impostos para este país: o resultado cobre só taxas e custos.", inUsd: "≈ {usd} por hora" },
    compare: { add: "Adicionar vaga", label: "Nome", rate: "Tarifa por hora", currency: "Moeda", hours: "Horas / semana", fee: "Taxa (%)", base: "Comparar em", perHour: "Líquido por hora", perMonth: "Líquido por mês", best: "Melhor", unknown: "Moeda indisponível", remove: "Remover", job: "Vaga {n}" },
    fx: { amount: "Valor", from: "De", to: "Para", fee: "Taxa de transferência (%)", fixed: "Taxa fixa", received: "Recebes cerca de", rate: "Câmbio", source: "Taxa de referência do Banco Central Europeu de {date}", noData: "O câmbio não está disponível agora.", swap: "Trocar moedas" },
    pay: { title: "Pay Index", field: "Área", overall: "Todas as áreas", median: "Mediana", range: "Metade central", roles: "{n} vagas com pagamento indicado", updated: "Atualizado a {date}", none: "Ainda não há vagas suficientes com pagamento indicado." },
    saved: { title: "Simulações guardadas", save: "Guardar simulação", name: "Nome", empty: "Ainda não guardaste nada.", limit: "O plano grátis guarda até 5 simulações.", load: "Abrir", remove: "Apagar", done: "Guardado" },
  },
  es: {
    title: "Calculadora",
    intro: "Calcula la tarifa por hora que necesitas, compara ofertas y convierte lo que cobras.",
    tabs: { target: "Tarifa objetivo", compare: "Comparar ofertas", fx: "Moneda y comisiones" },
    disclaimer: "Solo estimaciones. No es asesoramiento fiscal ni financiero; para tus impuestos, habla con un asesor certificado.",
    range: "Entre {min} y {max}.",
    fixFields: "Corrige los campos marcados para ver tu tarifa mínima.",
    target: { net: "Lo que quieres cobrar al mes (neto)", currency: "Moneda", hours: "Horas por semana", vacation: "Semanas de vacaciones al año", expenses: "Costes mensuales", fee: "Comisión de pago (%)", country: "País para la estimación de impuestos", noCountry: "Sin estimación de impuestos", result: "Tarifa mínima", perHour: "por hora", perYear: "Bruto al año", tax: "Impuestos y cotizaciones estimados", fees: "Comisiones de pago", costs: "Costes", notModelled: "Sin estimación de impuestos para este país: el resultado cubre solo comisiones y costes.", inUsd: "≈ {usd} por hora" },
    compare: { add: "Añadir oferta", label: "Nombre", rate: "Tarifa por hora", currency: "Moneda", hours: "Horas / semana", fee: "Comisión (%)", base: "Comparar en", perHour: "Neto por hora", perMonth: "Neto al mes", best: "Mejor", unknown: "Moneda no disponible", remove: "Quitar", job: "Oferta {n}" },
    fx: { amount: "Importe", from: "De", to: "A", fee: "Comisión de transferencia (%)", fixed: "Comisión fija", received: "Recibes aproximadamente", rate: "Tipo de cambio", source: "Tipo de referencia del Banco Central Europeo del {date}", noData: "El tipo de cambio no está disponible ahora.", swap: "Intercambiar monedas" },
    pay: { title: "Pay Index", field: "Área", overall: "Todas las áreas", median: "Mediana", range: "Mitad central", roles: "{n} ofertas con pago indicado", updated: "Actualizado el {date}", none: "Aún no hay suficientes ofertas con pago indicado." },
    saved: { title: "Simulaciones guardadas", save: "Guardar simulación", name: "Nombre", empty: "Aún no guardaste nada.", limit: "El plan gratuito guarda hasta 5 simulaciones.", load: "Abrir", remove: "Eliminar", done: "Guardado" },
  },
};
