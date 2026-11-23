import { accountsHref, parseAccountsParams } from "./app-accounts-config";
import { inboxHref, type InboxFilters } from "./support-inbox-config";

/** Normalize a return from the authorized account table into a local URL with known filters. */
export function parseAccountsReturn(raw: string | string[] | undefined) {
  if (typeof raw !== "string" || raw.length > 2_048 || !raw.startsWith("/admin/app?")) return undefined;
  const query = new URLSearchParams(raw.slice("/admin/app?".length));
  if (query.get("tab") !== "accounts") return undefined;
  return accountsHref(parseAccountsParams(Object.fromEntries(query)));
}

export function inboxAccountHref(filters: InboxFilters, ticket: string | undefined, accountsReturn?: string) {
  const href = inboxHref(filters, ticket);
  return accountsReturn ? `${href}&${new URLSearchParams({ accountsReturn })}` : href;
}

export function subscriberFromInboxHref(accountId: string, filters: InboxFilters, ticketId: string, accountsReturn?: string) {
  const query = new URLSearchParams(inboxHref(filters, ticketId).split("?")[1]);
  query.delete("tab");
  query.set("from", "support");
  if (accountsReturn) query.set("accountsReturn", accountsReturn);
  return `/admin/app/${encodeURIComponent(accountId)}?${query}`;
}
