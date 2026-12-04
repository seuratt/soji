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
  /** InfoTip texts (04/12): what each field really asks for, matching lib/app/calc.ts. `label` names the ⓘ button. */
  help: {
    label: string;
    target: { net: string; currency: string; hours: string; vacation: string; expenses: string; fee: string; country: string };
    compare: { base: string; rate: string; hours: string; fee: string };
    fx: { amount: string; fee: string; fixed: string };
  };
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
    help: {
      label: "What it means: {label}",
      target: {
        net: "What you want left each month after payment fees, the estimated tax and your monthly costs. Example: 2000 if you need 2000 a month to live on.",
        currency: "The currency of your take-home and monthly costs. Example: with EUR, 2000 and 100 are read as euros and the rate comes out in euros (and in USD, to compare with jobs paid in dollars).",
        hours: "Only the hours you can charge for. Looking for work, tests and admin do not count. Example: 30 hours a week with 4 weeks off = 1440 paid hours a year.",
        vacation: "Weeks a year you will not work and not be paid: holidays, sick days, breaks between contracts. Example: 4 means you charge for 48 weeks.",
        expenses: "What you pay every month to be able to work: internet, software, coworking, accountant, health insurance. Leave out rent and food unless you want the rate to cover them. Example: 100.",
        fee: "The % the platform or payment service keeps (platform fee, Payoneer, Wise, PayPal). Example: 3 means you receive 97 of every 100. Up to 30%.",
        country: "Where you pay tax. We estimate income tax and social contributions with a standard regime of that country and default values: a rough figure, not your exact tax. With no country, only fees and costs are counted.",
      },
      compare: {
        base: "The currency in which every offer is converted and compared (European Central Bank reference rate). Taxes are not included in this comparison.",
        rate: "The hourly rate the offer pays, before the fee, in the currency of the offer. Example: 20 for 20 USD per hour.",
        hours: "Hours per week you expect to work on this job. The monthly figure uses 4.33 weeks per month. Example: 20 hours a week = about 87 hours a month.",
        fee: "The % kept by the platform or the payment service on this job. Example: with 20 per hour and 10, you keep 18 per hour. Up to 30%.",
      },
      fx: {
        amount: "How much is sent, in the From currency, before any fee. Example: 1000 USD paid by the platform.",
        fee: "The % the transfer service charges on the amount. Example: 1 takes 10 from 1000. We use the ECB reference rate; if the service's own rate is worse, add that margin here too (up to 30% in all).",
        fixed: "A flat fee per transfer, in the From currency, taken after the %. Example: 5 for a withdrawal that costs 5 USD.",
      },
    },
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
    help: {
      label: "O que é: {label}",
      target: {
        net: "O que queres que te sobre por mês depois das taxas de pagamento, dos impostos estimados e dos custos mensais. Ex.: 2000 se precisas de 2000 por mês para viver.",
        currency: "A moeda do valor líquido e dos custos mensais. Ex.: com EUR, 2000 e 100 são euros e a tarifa sai em euros (e em USD, para comparares com vagas pagas em dólares).",
        hours: "Só as horas que consegues cobrar. Procurar trabalho, testes e burocracia não contam. Ex.: 30 horas por semana com 4 semanas de férias = 1440 horas pagas por ano.",
        vacation: "Semanas por ano em que não vais trabalhar nem receber: férias, doença, pausas entre contratos. Ex.: 4 quer dizer que cobras 48 semanas.",
        expenses: "O que pagas todos os meses para poderes trabalhar: internet, software, coworking, contabilista, seguro de saúde. Não ponhas renda nem comida, a não ser que queiras que a tarifa as cubra. Ex.: 100.",
        fee: "A % que a plataforma ou o serviço de pagamento fica para si (taxa da plataforma, Payoneer, Wise, PayPal). Ex.: 3 quer dizer que recebes 97 de cada 100. Até 30 %.",
        country: "Onde pagas impostos. Estimamos o imposto sobre o rendimento e as contribuições com um regime padrão desse país e valores por omissão: é um valor aproximado, não o teu imposto exato. Sem país, só contam taxas e custos.",
      },
      compare: {
        base: "A moeda para a qual cada proposta é convertida e comparada (taxa de referência do Banco Central Europeu). Os impostos não entram nesta comparação.",
        rate: "A tarifa por hora que a proposta paga, antes da taxa, na moeda da proposta. Ex.: 20 para 20 USD por hora.",
        hours: "Horas por semana que esperas trabalhar nesta vaga. O valor mensal usa 4,33 semanas por mês. Ex.: 20 horas por semana = cerca de 87 horas por mês.",
        fee: "A % que a plataforma ou o serviço de pagamento fica desta vaga. Ex.: com 20 por hora e 10, ficas com 18 por hora. Até 30 %.",
      },
      fx: {
        amount: "Quanto é enviado, na moeda de origem (De), antes de qualquer taxa. Ex.: 1000 USD pagos pela plataforma.",
        fee: "A % que o serviço de transferência cobra sobre o valor. Ex.: 1 tira 10 de 1000. Usamos a taxa de referência do BCE; se o câmbio do serviço for pior, junta aqui também essa margem (até 30 % no total).",
        fixed: "Um valor fixo por transferência, na moeda de origem, descontado depois da %. Ex.: 5 para um levantamento que custa 5 USD.",
      },
    },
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
    help: {
      label: "Qué es: {label}",
      target: {
        net: "Lo que quieres que te quede al mes después de las comisiones de pago, los impuestos estimados y los costes mensuales. Ej.: 2000 si necesitas 2000 al mes para vivir.",
        currency: "La moneda del neto y de los costes mensuales. Ej.: con EUR, 2000 y 100 son euros y la tarifa sale en euros (y en USD, para comparar con ofertas pagadas en dólares).",
        hours: "Solo las horas que puedes cobrar. Buscar trabajo, pruebas y papeleo no cuentan. Ej.: 30 horas a la semana con 4 semanas libres = 1440 horas pagadas al año.",
        vacation: "Semanas al año en que no vas a trabajar ni cobrar: vacaciones, enfermedad, pausas entre contratos. Ej.: 4 significa que cobras 48 semanas.",
        expenses: "Lo que pagas cada mes para poder trabajar: internet, software, coworking, gestor, seguro médico. No pongas alquiler ni comida, salvo que quieras que la tarifa los cubra. Ej.: 100.",
        fee: "El % que se queda la plataforma o el servicio de pago (comisión de la plataforma, Payoneer, Wise, PayPal). Ej.: 3 significa que recibes 97 de cada 100. Hasta el 30 %.",
        country: "Donde pagas impuestos. Estimamos el impuesto sobre la renta y las cotizaciones con un régimen estándar de ese país y valores por defecto: es una cifra aproximada, no tu impuesto exacto. Sin país, solo cuentan comisiones y costes.",
      },
      compare: {
        base: "La moneda a la que se convierte y compara cada oferta (tipo de referencia del Banco Central Europeo). Los impuestos no entran en esta comparación.",
        rate: "La tarifa por hora que paga la oferta, antes de la comisión, en la moneda de la oferta. Ej.: 20 para 20 USD por hora.",
        hours: "Horas a la semana que esperas trabajar en esta oferta. La cifra mensual usa 4,33 semanas por mes. Ej.: 20 horas a la semana = unas 87 horas al mes.",
        fee: "El % que se queda la plataforma o el servicio de pago en esta oferta. Ej.: con 20 por hora y 10, te quedas 18 por hora. Hasta el 30 %.",
      },
      fx: {
        amount: "Cuánto se envía, en la moneda de origen (De), antes de cualquier comisión. Ej.: 1000 USD pagados por la plataforma.",
        fee: "El % que cobra el servicio de transferencia sobre el importe. Ej.: 1 quita 10 de 1000. Usamos el tipo de referencia del BCE; si el cambio del servicio es peor, suma aquí también ese margen (hasta el 30 % en total).",
        fixed: "Un importe fijo por transferencia, en la moneda de origen, descontado después del %. Ej.: 5 para una retirada que cuesta 5 USD.",
      },
    },
  },
};
