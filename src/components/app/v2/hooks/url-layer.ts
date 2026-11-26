/**
 * URL of the current page with `?param=value` set (or removed when `value` is null), keeping every other parameter
 * in its order. Pure, used by `useUrlLayer` (APP-507).
 */
export function layerHref(pathname: string, search: string, param: string, value: string | null): string {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (value === null) q.delete(param);
  else q.set(param, value);
  const s = q.toString();
  return s ? `${pathname}?${s}` : pathname;
}
