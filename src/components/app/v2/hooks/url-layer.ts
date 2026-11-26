/**
 * URL of the current page with `?param=value` set (or removed when `value` is null), keeping every other parameter
 * in its order. Pure, used by `useUrlLayer` (APP-507).
 */
export function layerHref(pathname: string, search: string, param: string, value: string | null): string {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (value === null) q.delete(param);
  else q.set(param, value);
  // Commas and colons stay readable (`cmp=a,tech:b`, APP-518 QA M3); both are valid in a query string.
  const s = q.toString().replace(/%2C/gi, ",").replace(/%3A/gi, ":");
  return s ? `${pathname}?${s}` : pathname;
}
