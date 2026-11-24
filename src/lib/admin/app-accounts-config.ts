export type AccountsParams = Record<string, string | string[] | undefined>;

export const accountScopes = { app: "Contas da App", academy: "Só Academy", invites: "Convites", disabled: "Desativadas" } as const;
export const accountOrigins = { app: "SOJI App", academy: "Academy", unknown: "Por confirmar" } as const;
export const accountStates = {
  free: "Gratuito", readonly: "Só de leitura", trial: "Em trial", active: "PRO ativo",
  late: "Pagamento em atraso", ending: "Cancelamento agendado", offered: "PRO oferecido",
} as const;
export const accountVerification = { confirmed: "Email confirmado", pending: "Email por confirmar" } as const;
export const accountSorts = {
  recent: "Mais recentes", oldest: "Mais antigas", name: "Nome A–Z", name_desc: "Nome Z–A",
  email: "Email A–Z", email_desc: "Email Z–A",
} as const;

function option<T extends Record<string, string>>(options: T, value: AccountsParams[string]): keyof T | undefined {
  return typeof value === "string" && Object.hasOwn(options, value) ? value as keyof T : undefined;
}

export function parseAccountsParams(params: AccountsParams) {
  const scope = option(accountScopes, params.scope) ?? "app";
  const disabled = scope === "disabled";
  const identityFilters = !disabled && scope !== "invites";
  const number = typeof params.page === "string" && /^[1-9]\d{0,14}$/.test(params.page) ? Number(params.page) : 1;
  return {
    scope,
    q: !disabled && typeof params.q === "string" ? params.q.trim().slice(0, 120) : "",
    state: !identityFilters ? undefined : option(accountStates, params.state),
    origin: !identityFilters ? undefined : option(accountOrigins, params.origin),
    verification: !identityFilters ? undefined : option(accountVerification, params.verification),
    sort: (disabled && params.sort !== "oldest" ? undefined : option(accountSorts, params.sort)) ?? "recent",
    page: number,
    size: params.size === "50" ? 50 : params.size === "100" ? 100 : 20,
  } as const;
}

export type AccountsFilters = ReturnType<typeof parseAccountsParams>;

function appendFilters(query: URLSearchParams, filters: Partial<AccountsFilters>) {
  if (filters.scope && filters.scope !== "app") query.set("scope", filters.scope);
  if (filters.q) query.set("q", filters.q);
  if (filters.state) query.set("state", filters.state);
  if (filters.origin) query.set("origin", filters.origin);
  if (filters.verification) query.set("verification", filters.verification);
  if (filters.sort && filters.sort !== "recent") query.set("sort", filters.sort);
  if (filters.page && filters.page > 1) query.set("page", String(filters.page));
  if (filters.size && filters.size !== 20) query.set("size", String(filters.size));
  return query;
}

export function accountsHref(filters: Partial<AccountsFilters> = {}) {
  return `/admin/app?${appendFilters(new URLSearchParams({ tab: "accounts" }), filters)}`;
}

export function accountDetailHref(id: string, filters: AccountsFilters) {
  return `/admin/app/${encodeURIComponent(id)}?${appendFilters(new URLSearchParams({ from: "accounts" }), filters)}`;
}
