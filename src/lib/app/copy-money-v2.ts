import type { AppLocale } from "./copy";

/**
 * Copy for the v2 Dinheiro page shell (APP-525): header, the three tabs, the Ferramentas menu and the plan states.
 * The content of each tab keeps its own copy (FINANCE_COPY, PLATFORMS_COPY) until APP-526–528.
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
  },
};

export const MONEY_TABS: MoneyTab[] = ["summary", "movements", "platforms"];

/** `?tab=` → a known tab (summary by default). */
export function moneyTab(raw: string | string[] | undefined | null): MoneyTab {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "movements" || v === "platforms" ? v : "summary";
}
