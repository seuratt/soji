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
  },
};

export const MONEY_TABS: MoneyTab[] = ["summary", "movements", "platforms"];

/** `?tab=` → a known tab (summary by default). */
export function moneyTab(raw: string | string[] | undefined | null): MoneyTab {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v === "movements" || v === "platforms" ? v : "summary";
}
