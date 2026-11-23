import type { AppLocale } from "../copy";
import type { Unit } from "./engine";

/**
 * Suggested reminders (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). Dates are suggestions the person can edit; tax
 * ones carry the official source and the "confirm with the source or your accountant" note in the form. Checked 2026-11-12 on
 * the official sites: irs.gov (1040-ES), seg-social.pt (quarterly return, 10–20 payment), AEAT calendario 2026 (130/303:
 * 1–20 Apr/Jul/Oct, 1–30 Jan), gov.br/receitafederal (carnê-leão: last business day of the next month; DASN-SIMEI 31 May;
 * IRPF 2026 29 May). PT VAT quarterly: CIVA art. 41 — 20th of the 2nd month after the quarter, Q2 until 20 Sep, payment by the 25th.
 */

export const PALETTE = ["indigo", "sky", "emerald", "amber", "rose", "violet", "slate", "orange"] as const;
export type PaletteKey = (typeof PALETTE)[number];
/** Swatch colours (work in light and dark mode: mid saturation). */
export const PALETTE_HEX: Record<PaletteKey, string> = {
  indigo: "#6366f1",
  sky: "#0ea5e9",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  violet: "#8b5cf6",
  slate: "#64748b",
  orange: "#f97316",
};

export type CategoryKey = "tax" | "social" | "invoices" | "platforms" | "personal";
export const DEFAULT_CATEGORIES: { key: CategoryKey; color: PaletteKey; name: Record<AppLocale, string> }[] = [
  { key: "tax", color: "rose", name: { en: "Taxes", pt: "Impostos", es: "Impuestos" } },
  { key: "social", color: "amber", name: { en: "Social Security", pt: "Segurança Social", es: "Seguridad Social" } },
  { key: "invoices", color: "emerald", name: { en: "Invoices", pt: "Faturas", es: "Facturas" } },
  { key: "platforms", color: "indigo", name: { en: "Platforms", pt: "Plataformas", es: "Plataformas" } },
  { key: "personal", color: "slate", name: { en: "Personal", pt: "Pessoal", es: "Personal" } },
];

export type TemplateSeries = { unit: Unit; interval: number; byMonths?: number[]; monthDay?: number; weekday?: number };
export type Template = {
  key: string;
  /** "ALL" = generic; otherwise ISO country of the profile it is suggested for. */
  country: "ALL" | "PT" | "ES" | "BR" | "US";
  category: CategoryKey;
  title: Record<AppLocale, string>;
  note: Record<AppLocale, string>;
  /** One template may need several series (Spain: 20 Apr/Jul/Oct and 30 Jan). */
  series: TemplateSeries[];
  leadDays: 0 | 1 | 3 | 7;
  source?: string;
};

const t = (en: string, pt: string, es: string) => ({ en, pt, es });

export const TEMPLATES: Template[] = [
  // Generic
  { key: "invoices-month-end", country: "ALL", category: "invoices", leadDays: 0, series: [{ unit: "MONTH", interval: 1, monthDay: -1 }],
    title: t("Send this month's invoices", "Passar as faturas do mês", "Emitir las facturas del mes"),
    note: t("Issue every invoice for work done this month.", "Emite todas as faturas do trabalho feito este mês.", "Emite todas las facturas del trabajo de este mes.") },
  { key: "check-platform-payments", country: "ALL", category: "platforms", leadDays: 0, series: [{ unit: "WEEK", interval: 1, weekday: 5 }],
    title: t("Check platform payments", "Verificar pagamentos das plataformas", "Revisar pagos de las plataformas"),
    note: t("Compare what the platforms paid with your hours and log it in Finance.", "Compara o que as plataformas pagaram com as tuas horas e regista nas Finanças.", "Compara lo que pagaron las plataformas con tus horas y regístralo en Finanzas.") },
  { key: "review-month", country: "ALL", category: "personal", leadDays: 0, series: [{ unit: "MONTH", interval: 1, monthDay: 1 }],
    title: t("Review last month's earnings and goal", "Rever os ganhos e a meta do mês", "Revisar ingresos y objetivo del mes"),
    note: t("Open Finance, close last month and set this month's goal.", "Abre as Finanças, fecha o mês anterior e define a meta deste mês.", "Abre Finanzas, cierra el mes anterior y fija el objetivo de este mes.") },
  { key: "update-cv", country: "ALL", category: "personal", leadDays: 0, series: [{ unit: "MONTH", interval: 3 }],
    title: t("Update your CV and profile", "Atualizar o CV e o perfil", "Actualizar tu CV y perfil"),
    note: t("Add new projects and skills so the weekly Market Match stays accurate.", "Junta projetos e skills novos para o Market Match semanal acertar.", "Añade proyectos y habilidades nuevos para que el Market Match semanal acierte.") },
  { key: "renew-document", country: "ALL", category: "personal", leadDays: 7, series: [{ unit: "YEAR", interval: 1 }],
    title: t("Renew a document or insurance", "Renovar um documento ou seguro", "Renovar un documento o seguro"),
    note: t("Edit the title and date: ID, visa, professional insurance…", "Edita o título e a data: documento, visto, seguro profissional…", "Edita el título y la fecha: documento, visado, seguro profesional…") },
  // Portugal
  { key: "pt-ss-quarterly", country: "PT", category: "social", leadDays: 7, source: "https://www.seg-social.pt/trabalhadores-independentes", series: [{ unit: "MONTH", interval: 1, byMonths: [1, 4, 7, 10], monthDay: -1 }],
    title: t("Portugal · Social Security quarterly return", "Declaração trimestral à Segurança Social", "Portugal · declaración trimestral a la Seguridad Social"),
    note: t("Declare the previous 3 months' income in Segurança Social Direta, by the last day of Jan/Apr/Jul/Oct.", "Declara na Segurança Social Direta os rendimentos dos 3 meses anteriores, até ao último dia de jan/abr/jul/out.", "Declara en la Segurança Social Direta los ingresos de los 3 meses anteriores, hasta el último día de ene/abr/jul/oct.") },
  { key: "pt-ss-payment", country: "PT", category: "social", leadDays: 3, source: "https://www.seg-social.pt/trabalhadores-independentes", series: [{ unit: "MONTH", interval: 1, monthDay: 20 }],
    title: t("Portugal · pay Social Security contributions", "Pagar as contribuições à Segurança Social", "Portugal · pagar las cotizaciones a la Seguridad Social"),
    note: t("Monthly contributions are paid between the 10th and the 20th.", "As contribuições mensais pagam-se entre os dias 10 e 20.", "Las cotizaciones mensuales se pagan entre los días 10 y 20.") },
  { key: "pt-vat-quarterly", country: "PT", category: "tax", leadDays: 7, source: "https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/default.aspx", series: [{ unit: "MONTH", interval: 1, byMonths: [2, 5, 9, 11], monthDay: 20 }],
    title: t("Portugal · quarterly VAT return", "IVA trimestral: declaração periódica", "Portugal · declaración trimestral de IVA"),
    note: t("Quarterly regime: return by 20 Feb, 20 May, 20 Sep (Q2 has until September) and 20 Nov; payment by the 25th of the same month.", "Regime trimestral: entrega até 20 de fev, 20 de mai, 20 de set (o 2.º trimestre vai até setembro) e 20 de nov; pagamento até dia 25 do mesmo mês.", "Régimen trimestral: presentación hasta el 20 de feb, 20 de may, 20 de sep (el 2.º trimestre va hasta septiembre) y 20 de nov; pago hasta el día 25 del mismo mes.") },
  { key: "pt-irs", country: "PT", category: "tax", leadDays: 7, source: "https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/calendario_fiscal/Pages/default.aspx", series: [{ unit: "YEAR", interval: 1, byMonths: [6], monthDay: 30 }],
    title: t("Portugal · annual IRS return", "Entregar o IRS anual", "Portugal · declaración anual del IRS"),
    note: t("Filing runs from 1 April to 30 June.", "A entrega decorre de 1 de abril a 30 de junho.", "La presentación va del 1 de abril al 30 de junio.") },
  // Spain
  { key: "es-130-303", country: "ES", category: "tax", leadDays: 7, source: "https://sede.agenciatributaria.gob.es/Sede/ayuda/calendario-contribuyente/calendario-contribuyente-2026/plazos-presentacion-autoliquidaciones-domiciliacion-bancaria.html", series: [{ unit: "YEAR", interval: 1, byMonths: [4, 7, 10], monthDay: 20 }, { unit: "YEAR", interval: 1, byMonths: [1], monthDay: 30 }],
    title: t("Spain · forms 130 and 303 (quarterly)", "Espanha · modelos 130 e 303 (trimestral)", "Modelos 130 y 303 (trimestral)"),
    note: t("Q1–Q3: 1–20 Apr/Jul/Oct. Q4: 1–30 Jan.", "1.º–3.º trimestre: 1 a 20 de abr/jul/out. 4.º: 1 a 30 de jan.", "1T–3T: del 1 al 20 de abr/jul/oct. 4T: del 1 al 30 de ene.") },
  { key: "es-renta", country: "ES", category: "tax", leadDays: 7, source: "https://sede.agenciatributaria.gob.es/Sede/Renta.html", series: [{ unit: "YEAR", interval: 1, byMonths: [6], monthDay: 30 }],
    title: t("Spain · annual income tax (Renta)", "Espanha · declaração da Renta", "Declaración de la Renta"),
    note: t("The campaign usually runs from April to 30 June.", "A campanha decorre normalmente de abril a 30 de junho.", "La campaña suele ir de abril al 30 de junio.") },
  // Brazil
  { key: "br-carne-leao", country: "BR", category: "tax", leadDays: 3, source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/pagamento/carne-leao", series: [{ unit: "MONTH", interval: 1, monthDay: -1 }],
    title: t("Brazil · carnê-leão", "Brasil · carnê-leão", "Brasil · carnê-leão"),
    note: t("Due by the last business day of the month after the income was received.", "Vence no último dia útil do mês seguinte ao do recebimento.", "Vence el último día hábil del mes siguiente al cobro.") },
  { key: "br-das-mei", country: "BR", category: "tax", leadDays: 3, source: "https://www8.receita.fazenda.gov.br/SimplesNacional/", series: [{ unit: "MONTH", interval: 1, monthDay: 20 }],
    title: t("Brazil · DAS MEI", "Brasil · DAS MEI", "Brasil · DAS MEI"),
    note: t("Monthly, by the 20th (next business day if it falls on a weekend or holiday).", "Mensal, até dia 20 (próximo dia útil se calhar em fim de semana ou feriado).", "Mensual, hasta el día 20 (siguiente día hábil si cae en fin de semana o festivo).") },
  { key: "br-dasn-simei", country: "BR", category: "tax", leadDays: 7, source: "https://www8.receita.fazenda.gov.br/SimplesNacional/", series: [{ unit: "YEAR", interval: 1, byMonths: [5], monthDay: 31 }],
    title: t("Brazil · DASN-SIMEI (annual)", "Brasil · DASN-SIMEI (anual)", "Brasil · DASN-SIMEI (anual)"),
    note: t("MEI annual return, by 31 May.", "Declaração anual do MEI, até 31 de maio.", "Declaración anual del MEI, hasta el 31 de mayo.") },
  { key: "br-irpf", country: "BR", category: "tax", leadDays: 7, source: "https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda", series: [{ unit: "YEAR", interval: 1, byMonths: [5], monthDay: 31 }],
    title: t("Brazil · annual IRPF return", "Brasil · declaração do IRPF", "Brasil · declaración del IRPF"),
    note: t("Usually the last business day of May (29 May in 2026). Check the year's deadline on the Receita Federal site.", "Normalmente o último dia útil de maio (29 de maio em 2026). Confirma o prazo do ano no site da Receita Federal.", "Normalmente el último día hábil de mayo (29 de mayo en 2026). Confirma el plazo del año en la web de la Receita Federal.") },
  // United States
  { key: "us-1040-es", country: "US", category: "tax", leadDays: 7, source: "https://www.irs.gov/faqs/estimated-tax/individuals/individuals-2", series: [{ unit: "YEAR", interval: 1, byMonths: [1, 4, 6, 9], monthDay: 15 }],
    title: t("US · estimated tax (Form 1040-ES)", "EUA · imposto estimado (1040-ES)", "EE. UU. · impuesto estimado (1040-ES)"),
    note: t("Due 15 Apr, 15 Jun, 15 Sep and 15 Jan; next business day if it falls on a weekend or holiday.", "Vence a 15 de abr, 15 de jun, 15 de set e 15 de jan; dia útil seguinte se calhar ao fim de semana ou feriado.", "Vence el 15 de abr, 15 de jun, 15 de sep y 15 de ene; siguiente día hábil si cae en fin de semana o festivo.") },
  { key: "us-1040", country: "US", category: "tax", leadDays: 7, source: "https://www.irs.gov/filing", series: [{ unit: "YEAR", interval: 1, byMonths: [4], monthDay: 15 }],
    title: t("US · annual return (Form 1040)", "EUA · declaração anual (1040)", "EE. UU. · declaración anual (1040)"),
    note: t("Usually due 15 April.", "Normalmente até 15 de abril.", "Normalmente hasta el 15 de abril.") },
];

/** Start date for a template's series created today: the next weekday for weekly ones, today otherwise. */
export function templateStart(series: TemplateSeries, today: string): string {
  if (series.unit !== "WEEK" || series.weekday === undefined) return today;
  const d = new Date(`${today}T00:00:00Z`);
  const diff = (series.weekday - d.getUTCDay() + 7) % 7;
  return new Date(d.getTime() + diff * 86_400_000).toISOString().slice(0, 10);
}
