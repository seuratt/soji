import { z } from "zod";

export const views = {
  needs: "Precisa de resposta",
  unassigned: "Sem responsável",
  customer: "À espera do cliente",
  team: "À espera da equipa",
  resolved: "Resolvidos",
  all: "Todos os pedidos",
} as const;

export const categories = {
  ACCOUNT_ACCESS: "Conta e acesso", PAYMENTS: "Pagamentos", MARKET_MATCH: "Market Match",
  CV: "CV", ACADEMY: "Academy", TECHNICAL: "Erro técnico", OTHER: "Outros",
} as const;

export const states = {
  NEW: "Novo", IN_PROGRESS: "Em tratamento", WAITING_CUSTOMER: "À espera do cliente",
  WAITING_TEAM: "À espera da equipa", RESOLVED: "Resolvido",
} as const;

export const languages = {
  pt: "Português", en: "Inglês", es: "Espanhol", fr: "Francês", de: "Alemão",
  it: "Italiano", hi: "Hindi", unknown: "Sem idioma registado",
} as const;

export const priorities = { LOW: "Baixa", NORMAL: "Normal", HIGH: "Alta", URGENT: "Urgente" } as const;
export const resolveReasons = {
  SOLVED: "Problema resolvido", CUSTOMER_CONFIRMED: "Titular confirmou", DUPLICATE: "Pedido duplicado",
  OUT_OF_SCOPE: "Fora do âmbito", NO_RESPONSE: "Sem resposta do titular",
} as const;
export const reopenReasons = {
  FOLLOW_UP: "Acompanhamento", NEW_INFORMATION: "Nova informação", CLOSED_IN_ERROR: "Fechado por engano",
} as const;

export type InboxParams = Record<string, string | string[] | undefined>;
const one = (value: InboxParams[string]) => typeof value === "string" ? value : "";
const token = z.string().regex(/^[a-zA-Z0-9_-]{1,191}$/);
const option = <T extends object>(options: T, value: string) => Object.hasOwn(options, value) ? value as Extract<keyof T, string> : undefined;

export function parseInboxTicketId(value: InboxParams[string]) {
  const parsed = token.safeParse(one(value));
  return parsed.success ? parsed.data : undefined;
}

export function parseInboxParams(params: InboxParams) {
  const assignee = token.safeParse(one(params.assignee));
  const page = Number(one(params.page));
  return {
    view: option(views, one(params.view)) ?? "needs",
    q: one(params.q).trim().slice(0, 160),
    status: option(states, one(params.status)),
    category: option(categories, one(params.category)),
    locale: option(languages, one(params.locale)),
    assignee: assignee.success ? assignee.data : undefined,
    account: parseInboxTicketId(params.account),
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000) : 1,
  };
}

export type InboxFilters = ReturnType<typeof parseInboxParams>;
export function inboxHref(filters?: InboxFilters, ticket?: string) {
  const params = new URLSearchParams({ tab: "support" });
  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      if (value && !(key === "view" && value === "needs") && !(key === "page" && value === 1)) {
        params.set(key, String(value));
      }
    }
  }
  if (ticket) params.set("ticket", ticket);
  return `/admin/app?${params}`;
}

export function label(labels: Record<string, string>, value: string) {
  return Object.hasOwn(labels, value) ? labels[value] : "Por classificar";
}
